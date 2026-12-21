"""Read and save the authenticated account's homepage map."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.deps import REQUEST_TRANSACTION, get_current_user
from app.db import SessionLocal
from app.models.account_map import AccountMap
from app.models.users import User
from app.schemas.account_map import AccountMapResponse, SaveAccountMap

router = APIRouter(prefix="/account/map", tags=["account"])


@router.get("")
def read_map(
    current_user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> AccountMapResponse:
    saved = session.get(AccountMap, current_user.id)
    if saved is None:
        return AccountMapResponse(account_id=current_user.id, version=0, map=None)
    return AccountMapResponse(account_id=current_user.id, version=saved.version, map=saved.snapshot)


@router.put("")
def save_map(
    payload: SaveAccountMap,
    current_user: User = Depends(get_current_user),
) -> AccountMapResponse:
    if payload.account_id != current_user.id:
        raise HTTPException(status_code=403, detail="The signed-in account has changed.")
    snapshot = payload.map.model_dump(mode="json")
    version = payload.expected_version
    if version == 0:
        statement = (
            insert(AccountMap)
            .values(user_id=current_user.id, version=1, snapshot=snapshot)
            .on_conflict_do_nothing(index_elements=[AccountMap.user_id])
        )
    else:
        statement = (
            update(AccountMap)
            .where(AccountMap.user_id == current_user.id, AccountMap.version == version)
            .values(version=version + 1, snapshot=snapshot)
        )
    with SessionLocal.begin() as session:
        saved_version = session.scalar(statement.returning(AccountMap.version))
    if saved_version is None:
        raise HTTPException(status_code=409, detail="Your account map was saved on another device.")
    return AccountMapResponse(account_id=current_user.id, version=saved_version, map=payload.map)
