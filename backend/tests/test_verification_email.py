"""회원가입 인증 메일과 비밀번호 재설정 메일은 제목·본문이 달라야 한다."""

from utils.email import verification_email_content


def test_signup_email_is_not_the_password_reset_template():
    subject, html, text = verification_email_content('signup', '123456')
    assert subject == '[WodyBody] 회원가입 이메일 인증번호'
    assert '회원가입을 위한 인증번호' in html
    assert '회원가입을 위한 인증번호' in text
    assert '비밀번호 재설정' not in subject
    assert '비밀번호 재설정' not in html
    assert '비밀번호 재설정' not in text
    assert '123456' in html
    assert '123456' in text


def test_password_reset_email_keeps_its_own_template():
    subject, html, text = verification_email_content('password_reset', '654321', '테스터')
    assert subject == '[WodyBody] 비밀번호 재설정 인증번호'
    assert '비밀번호 재설정을 위한 인증번호를 발송해 드립니다.' in html
    assert '비밀번호 재설정을 위한 인증번호를 발송해 드립니다.' in text
    assert '회원가입' not in subject
    assert '654321' in text
    assert '테스터' in text
