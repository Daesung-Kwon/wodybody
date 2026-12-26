"""방장 인가: host_token SHA-256 상수시간 비교 또는 로그인 host_user_id."""

from __future__ import annotations

import hashlib
import hmac
from typing import Optional, Tuple

from flask import request

from live_wod.models import CrewRoom
from utils.auth import get_current_user_id

QUERY_TOKEN_KEYS = ('host_key', 'host_token', 'hostKey', 'token')


def sha256_hex(plain: str) -> str:
    return hashlib.sha256((plain or '').encode('utf-8')).hexdigest()


def host_token_matches(plain: str, stored_hash: str) -> bool:
    if not plain or not stored_hash:
        return False
    digest = sha256_hex(plain)
    if len(digest) != len(stored_hash):
        return False
    return hmac.compare_digest(digest, stored_hash)


def query_string_has_host_secret() -> bool:
    for key in QUERY_TOKEN_KEYS:
        if request.args.get(key):
            return True
    return False


def bearer_token() -> Optional[str]:
    header = request.headers.get('Authorization') or request.headers.get('authorization') or ''
    if not isinstance(header, str) or not header.lower().startswith('bearer '):
        return None
    token = header.split(' ', 1)[1].strip()
    return token or None


def host_key_header() -> Optional[str]:
    header = request.headers.get('X-Host-Key') or request.headers.get('x-host-key') or ''
    if not isinstance(header, str):
        return None
    token = header.strip()
    return token or None


def presented_host_token() -> Optional[str]:
    return bearer_token() or host_key_header()


def authorize_host(room: CrewRoom) -> Tuple[bool, Optional[int], Optional[str]]:
    """(ok, http_status_if_denied, error_code).

    토큰·로그인 모두 없으면 401, 있으나 불일치면 403.
    쿼리스트링 host_key 는 항상 거부한다.
    Authorization Bearer 와 X-Host-Key 모두 host_token_hash 와 상수시간 비교한다.
    """
    if query_string_has_host_secret():
        return False, 401, 'host_key_query_rejected'

    token = presented_host_token()
    if token and host_token_matches(token, room.host_token_hash):
        return True, None, None

    user_id = get_current_user_id()
    if user_id and room.host_user_id and int(user_id) == int(room.host_user_id):
        return True, None, None

    if not token and not user_id:
        return False, 401, 'unauthorized'
    return False, 403, 'forbidden'
