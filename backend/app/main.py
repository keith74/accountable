"""The app: its routes, the host names it answers to, and the shape of its errors."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import dashboard, db, rules, seed
from app.routes import activities, contacts, deals, organizations
from app.schemas import Problem, message_for


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = db.open_database(db.database_path(), seed.fill)
    yield
    app.state.engine.dispose()


app = FastAPI(
    title="Accountable",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

# Refusing other host names stops a web page elsewhere from reaching the app by pointing its own name at this computer
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


def error(
    status: int, message: str, fields: dict | None = None, deals: list | None = None
) -> JSONResponse:
    return JSONResponse(
        {"message": message, "fields": fields or {}, "deals": deals or []}, status
    )


@app.exception_handler(Problem)
def on_problem(request: Request, problem: Problem):
    return error(problem.status, problem.message, problem.fields, problem.deals)


@app.exception_handler(RequestValidationError)
def on_wrong_fields(request: Request, wrong: RequestValidationError):
    fields = {}
    for item in wrong.errors():
        if len(item["loc"]) > 1:
            fields.setdefault(str(item["loc"][-1]), message_for(item))
    return error(
        422,
        "Check the highlighted fields and try again."
        if fields
        else "This request isn't one the app understands.",
        fields,
    )


@app.exception_handler(HTTPException)
def on_http_error(request: Request, problem: HTTPException):
    return error(
        problem.status_code,
        "There's nothing at this address."
        if problem.status_code == 404
        else str(problem.detail),
    )


@app.exception_handler(Exception)
def on_unexpected(request: Request, problem: Exception):
    return error(500, "Something went wrong and nothing was changed. Try again.")


@app.get("/api/meta")
def meta():
    return {
        "today": rules.today().isoformat(),
        "stages": [
            {
                "name": stage,
                "usual_probability": rules.USUAL_PROBABILITY[stage],
                "open": rules.is_open(stage),
            }
            for stage in rules.STAGES
        ],
    }


for part in [organizations, contacts, deals, activities, dashboard]:
    app.include_router(part.router)
