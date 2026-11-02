import uuid
from app.core.security import verify_password, get_password_hash
from app.api.v1.auth import register, login
from app.schemas.auth import UserRegister, UserLogin

def test_argon2id_hashing():
    password = "SuperSecurePassword123!"
    hashed = get_password_hash(password)
    assert hashed != password
    assert hashed.startswith("$argon2id$")
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False

def test_user_registration_and_login(db):
    unique_email = f"dev_{uuid.uuid4().hex[:8]}@codeguardian.ai"
    reg_payload = UserRegister(
        email=unique_email,
        password="StrongPassword2026!",
        full_name="Senior Architect",
        role="developer"
    )
    res = register(reg_payload, db=db)
    assert "access_token" in res
    assert res["user"].email == unique_email

    login_payload = UserLogin(
        email=unique_email,
        password="StrongPassword2026!"
    )
    login_res = login(login_payload, db=db)
    assert "access_token" in login_res
    assert login_res["user"].email == unique_email
