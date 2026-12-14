"""SMTP transport for invitations and workspace notifications."""

import logging
import smtplib
from email.message import EmailMessage
from ssl import create_default_context

from app.config import Settings

logger = logging.getLogger(__name__)


def send_email(settings: Settings, email: str, subject: str, body: str) -> None:
    message = EmailMessage()
    message["From"] = settings.invitation_from
    message["To"] = email
    message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP(
        settings.invitation_smtp_host, settings.invitation_smtp_port, timeout=8
    ) as smtp:
        if settings.invitation_smtp_starttls:
            smtp.starttls(context=create_default_context())
        if settings.invitation_smtp_user:
            smtp.login(settings.invitation_smtp_user, settings.invitation_smtp_password)
        smtp.send_message(message)


def send_workspace_notice(settings: Settings, email: str, subject: str, path: str) -> None:
    link = str(settings.invitation_site_url).rstrip("/") + path
    try:
        send_email(settings, email, subject, f"Sign in to Tenor to open the item:\n{link}")
    except OSError:
        logger.warning("Workspace email delivery failed.")
