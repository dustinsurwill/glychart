from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import meals, metrics, settings, upload

app = FastAPI(title='Glychart API', version='0.1.0')

app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://localhost:5173'],
    allow_methods=['*'],
    allow_headers=['*'],
)

# In-memory session store — module-level dict, cleared on restart
SESSION_STORE: dict = {}

app.include_router(upload.router, prefix='/api')
app.include_router(metrics.router, prefix='/api')
app.include_router(meals.router, prefix='/api')
app.include_router(settings.router, prefix='/api')
