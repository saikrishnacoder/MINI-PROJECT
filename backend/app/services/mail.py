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

    stage = "connect"
    smtp = None
    try:
        smtp = smtplib.SMTP(
            settings.invitation_smtp_host.strip(), settings.invitation_smtp_port, timeout=8
        )
        if settings.invitation_smtp_starttls:
            stage = "starttls"
            smtp.starttls(context=create_default_context())
        if settings.invitation_smtp_user:
            stage = "authenticate"
            smtp.login(settings.invitation_smtp_user.strip(), settings.invitation_smtp_password)
        stage = "send"
        smtp.send_message(message)
    except OSError as exc:
        code = getattr(exc, "smtp_code", None)
        if isinstance(exc, smtplib.SMTPRecipientsRefused):
            code = next((code for code, _ in exc.recipients.values()), None)
        logger.warning(
            "SMTP failed stage=%s error=%s code=%s",
            stage,
            type(exc).__name__,
            code if isinstance(code, int) else "unavailable",
        )
        raise
    finally:
        if smtp is not None:
            # A disconnect during QUIT cannot undo an acknowledged delivery.
            try:
                smtp.quit()
            except OSError:
                smtp.close()


def send_workspace_notice(settings: Settings, email: str, subject: str, path: str) -> None:
    link = str(settings.invitation_site_url).rstrip("/") + path
    try:
        send_email(settings, email, subject, f"Sign in to Tenor to open the item:\n{link}")
    except OSError:
        logger.warning("Workspace email delivery failed.")
