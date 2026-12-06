import hashlib
import os
import time
from collections import deque
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator
import joblib
import pandas as pd

IS_PRODUCTION = (
    os.getenv("VERCEL") == "1"
    or os.getenv("ENV", "").lower() == "production"
    or os.getenv("NODE_ENV", "").lower() == "production"
)

app = FastAPI(
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)


@app.get("/")
def read_root():
    return {"status": "ok"}


# Konfigurasi CORS berbasis environment variable (tanpa wildcard method/header & tanpa credentials)
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
if _raw_origins.strip():
    ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
elif not IS_PRODUCTION:
    ALLOWED_ORIGINS = ["http://localhost:3000"]
else:
    ALLOWED_ORIGINS = []

if ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_credentials=False,
        allow_methods=["POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

# Verifikasi integritas SHA-256 sebelum deserialisasi pickle (joblib.load)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

EXPECTED_ARTIFACT_SHA256 = {
    "diabetes_model1.pkl": "a47a23f6897ec7ca57ed26c909d37892475504bf5de7fee64f953342f31fed61",
    "diabetes_scaler1.pkl": "4d0f7c9b65a46b2a962bf817e59e7390a12c0423f247e2703c00b1205b985696",
}


def _load_verified_artifact(filename: str):
    path = os.path.join(BASE_DIR, filename)
    expected_hash = EXPECTED_ARTIFACT_SHA256[filename]

    hasher = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            hasher.update(chunk)

    actual_hash = hasher.hexdigest()
    if actual_hash != expected_hash:
        raise RuntimeError(f"Integrity verification failed for model artifact: {filename}")

    return joblib.load(path)


model = _load_verified_artifact("diabetes_model1.pkl")
scaler = _load_verified_artifact("diabetes_scaler1.pkl")

# Sliding-window rate limiter per IP untuk mencegah flood CPU pada endpoint prediksi
RATE_LIMIT_MAX_REQUESTS = 30
RATE_LIMIT_WINDOW_SECONDS = 60.0
RATE_LIMIT_MAX_KEYS = 2000
_rate_limit_buckets: dict[str, deque[float]] = {}


def _get_client_ip(request: Request) -> str:
    vercel_fwd = request.headers.get("x-vercel-forwarded-for")
    if vercel_fwd:
        ip = vercel_fwd.split(",")[0].strip()
        if ip:
            return ip
    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        ip = fwd.split(",")[0].strip()
        if ip:
            return ip
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS

    if len(_rate_limit_buckets) >= RATE_LIMIT_MAX_KEYS and client_ip not in _rate_limit_buckets:
        oldest_key = next(iter(_rate_limit_buckets))
        del _rate_limit_buckets[oldest_key]

    bucket = _rate_limit_buckets.setdefault(client_ip, deque())
    while bucket and bucket[0] <= cutoff:
        bucket.popleft()

    if len(bucket) >= RATE_LIMIT_MAX_REQUESTS:
        retry_after = max(1, int(RATE_LIMIT_WINDOW_SECONDS - (now - bucket[0])))
        raise HTTPException(
            status_code=429,
            detail="Terlalu banyak permintaan. Silakan tunggu sebentar sebelum mencoba lagi.",
            headers={"Retry-After": str(retry_after)},
        )

    bucket.append(now)


# Struktur JSON tervalidasi dengan batas klinis wajar (menolak NaN/Infinity dan nilai absurd)
class DiabetesInput(BaseModel):
    usia: float = Field(..., ge=1, le=120, allow_inf_nan=False)
    jenis_kelamin: Literal[0, 1]  # 1 = Perempuan, 0 = Laki-laki
    imt: float = Field(..., ge=10, le=80, allow_inf_nan=False)
    sistolik: float = Field(..., ge=50, le=300, allow_inf_nan=False)
    diastolik: float = Field(..., ge=30, le=200, allow_inf_nan=False)
    glukosa: float = Field(..., ge=20, le=1000, allow_inf_nan=False)
    riwayat_hamil: int = Field(..., ge=0, le=25)
    riwayat_keluarga: Literal[0, 1]  # 1 = Ada, 0 = Tidak

    @model_validator(mode="after")
    def validate_clinical_consistency(self):
        if self.jenis_kelamin == 0 and self.riwayat_hamil > 0:
            raise ValueError("Riwayat kehamilan harus 0 untuk jenis kelamin laki-laki.")
        if self.diastolik >= self.sistolik:
            raise ValueError("Tekanan darah diastolik harus lebih rendah dari sistolik.")
        return self


@app.post("/api/predict")
def predict_diabetes(data: DiabetesInput, request: Request):
    _enforce_rate_limit(_get_client_ip(request))

    # 1. Mengonversi JSON menjadi DataFrame Pandas
    input_df = pd.DataFrame([{
        "Usia": data.usia,
        "Jenis Kelamin": data.jenis_kelamin,
        "IMT": data.imt,
        "Sistolik": data.sistolik,
        "Diastolik": data.diastolik,
        "Glukosa Darah Sewaktu": data.glukosa,
        "Riwayat Hamil": data.riwayat_hamil,
        "Riwayat Keluarga": data.riwayat_keluarga,
    }])

    # 2. Menormalisasi data
    input_scaled = scaler.transform(input_df)

    # 3. Mendapatkan nilai probabilitas
    probability = float(model.predict_proba(input_scaled)[0][1] * 100)

    # 4. Klasifikasi 2 kategori (Hibrida Klinis PERKENI & ML)
    if data.glukosa >= 200 or probability >= 50:
        hasil_teks = "Risiko Tinggi"
    else:
        hasil_teks = "Risiko Rendah"

    # Hanya kembalikan hasil prediksi (tidak meng-echo kembali data medis mentah)
    return {
        "prediksi": hasil_teks,
    }
