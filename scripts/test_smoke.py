import unittest
from unittest.mock import MagicMock, Mock, call, patch
from urllib.parse import parse_qs, urlsplit

from smoke import (
    INVITATION_SUBJECT,
    Browser,
    InvitationInbox,
    check_api,
    check_homepage,
    invite_member,
)

ORIGIN = "https://staging.example.com"
PROJECT = "/projects/synthetic"


def message(message_id, email, subject=INVITATION_SUBJECT):
    return {"ID": message_id, "Subject": subject, "To": [{"Address": email}]}


class ApiSmokeTests(unittest.TestCase):
    def test_bookmark_redirect_must_preserve_origin_path_and_query(self):
        browser = Browser(ORIGIN)
        path = PROJECT + "/team/?from=bookmark"
        canonical = PROJECT + "/team?from=bookmark"
        redirect = MagicMock(status=308, headers={"Location": canonical})
        page = MagicMock(status=200)
        page.read.return_value = b"Projects | Tenor"
        with patch.object(browser.opener, "open", side_effect=[redirect, page]) as fetch:
            self.assertEqual(
                browser.request(path, step="bookmark", canonical=canonical), "Projects | Tenor"
            )
            self.assertEqual(fetch.call_args.args[0].full_url, ORIGIN + canonical)
        for location in (PROJECT + "/team", "https://other.example" + canonical):
            redirect.headers["Location"] = location
            with (
                patch.object(browser.opener, "open", return_value=redirect) as fetch,
                self.assertRaisesRegex(AssertionError, "unexpected redirect"),
            ):
                browser.request(path, step="bookmark", canonical=canonical)
            fetch.assert_called_once()

    def test_homepage_checks_actual_hero_with_reordered_classes(self):
        heading = '<h1 id="role-title">Choose your role.</h1>'
        for classes in ("role-landing", "role-landing home-hero", "home-hero role-landing"):
            check_homepage(f'<section class="{classes}">{heading}</section>')
        for html in (
            '<section class="role-landing"></section>' + heading,
            f'<section class="role-landing-copy">{heading}</section>',
            "<main>Tenor</main>",
        ):
            with self.assertRaises(AssertionError):
                check_homepage(html)

    def test_probes_require_the_database_even_when_the_process_is_alive(self):
        browser = Mock()
        browser.api.side_effect = [
            {"service": "tenor-api", "status": "ok"},
            {"service": "tenor-api", "status": "unavailable"},
        ]
        with self.assertRaisesRegex(RuntimeError, "/ready"):
            check_api(browser)
        self.assertEqual(browser.api.call_args_list, [call("/health"), call("/ready")])


class InvitationSmokeTests(unittest.TestCase):
    def test_account_code_matches_the_expected_email_and_preserves_leading_zeros(self):
        inbox = InvitationInbox("https://mail.example.com")
        email = "owner@example.com"
        reset = "a" * 20
        with (
            patch.object(inbox, "invitation_ids", side_effect=[{"verify"}, {"reset"}]),
            patch.object(inbox.browser, "api", return_value={"Text": f"{reset}\r\n001234\r\n"}),
        ):
            self.assertEqual(inbox.account_code(email), "001234")
            self.assertEqual(inbox.account_code(email, "Reset your Tenor password"), reset)

    def test_workflow_accepts_inline_invitations_without_an_inbox(self):
        code = "i" * 43
        owner = Mock(origin=ORIGIN)
        owner.api.return_value = {"email_sent": False, "code": code}
        recipient = Mock()
        recipient.api.side_effect = [{"project_id": "synthetic"}, {"role": "developer"}]

        invite_member(owner, recipient, PROJECT, "developer@example.com", "developer", None)

        self.assertEqual(
            recipient.api.call_args_list,
            [call("/invitations/accept", {"code": code}), call(PROJECT)],
        )

    def test_smtp_handoffs_read_the_fresh_invite_for_each_role(self):
        for role in ("developer", "approver"):
            with self.subTest(role=role):
                email = f"{role}@example.com"
                code = role[0] * 43
                old = message("old", email)
                inbox = InvitationInbox("https://mail.example.com")
                with (
                    patch.object(
                        inbox.browser,
                        "api",
                        side_effect=[
                            {"messages": [old]},
                            {"messages": [old]},
                            {
                                "messages": [
                                    old,
                                    message("other-email", f"different-{email}"),
                                    message(
                                        "other-subject",
                                        email,
                                        "New Tenor work assignment",
                                    ),
                                    message("new", email.upper()),
                                ]
                            },
                            {"Text": f"Accept your invitation:\r\n{ORIGIN}/join#{code}\r\n"},
                        ],
                    ) as mail,
                    patch("smoke.sleep"),
                ):
                    owner = Mock(origin=ORIGIN)

                    def invitation(*_args, **_options):
                        self.assertEqual(mail.call_count, 1)
                        return {"email_sent": True}

                    owner.api.side_effect = invitation
                    recipient = Mock()
                    recipient.api.side_effect = [
                        {"project_id": "synthetic"},
                        {"role": role},
                    ]

                    invite_member(owner, recipient, PROJECT, email, role, inbox, require_smtp=True)

                    query = parse_qs(urlsplit(mail.call_args_list[0].args[0]).query)
                    self.assertEqual(
                        query["query"], [f'to:"{email}" subject:"{INVITATION_SUBJECT}"']
                    )
                    self.assertEqual(mail.call_args_list[-1], call("/message/new"))
                    owner.api.assert_called_once_with(
                        f"{PROJECT}/invitations",
                        {"email": email, "role": role},
                        status=201,
                    )
                    self.assertEqual(
                        recipient.api.call_args_list,
                        [call("/invitations/accept", {"code": code}), call(PROJECT)],
                    )

    def test_smtp_required_rejects_inline_invitation(self):
        owner = Mock(origin=ORIGIN)
        owner.api.return_value = {"email_sent": False, "code": "i" * 43}
        recipient = Mock()
        inbox = Mock()
        with self.assertRaisesRegex(RuntimeError, "not delivered by SMTP"):
            invite_member(
                owner,
                recipient,
                PROJECT,
                "developer@example.com",
                "developer",
                inbox,
                require_smtp=True,
            )
        recipient.api.assert_not_called()
        inbox.wait_for_code.assert_not_called()

    def test_smtp_requires_an_inbox_instead_of_an_inline_code(self):
        owner = Mock(origin=ORIGIN)
        owner.api.return_value = {"email_sent": True}
        recipient = Mock()
        with self.assertRaisesRegex(RuntimeError, "SMOKE_MAILPIT_URL"):
            invite_member(owner, recipient, PROJECT, "developer@example.com", "developer", None)
        recipient.api.assert_not_called()

    def test_existing_messages_do_not_satisfy_a_new_invite(self):
        inbox = InvitationInbox("https://mail.example.com")
        with (
            patch.object(inbox, "invitation_ids", return_value={"old"}),
            self.assertRaisesRegex(RuntimeError, "Timed out"),
        ):
            inbox.wait_for_code("developer@example.com", ORIGIN, {"old"}, timeout=0)

    def test_invitations_for_another_origin_are_rejected(self):
        inbox = InvitationInbox("https://mail.example.com")
        with (
            patch.object(inbox, "invitation_ids", return_value={"new"}),
            patch.object(
                inbox.browser,
                "api",
                return_value={"Text": f"https://other.example.com/join#{'x' * 43}"},
            ),
            self.assertRaisesRegex(RuntimeError, "invitation for staging"),
        ):
            inbox.wait_for_code("developer@example.com", ORIGIN, set())

    def test_multiple_fresh_invitations_are_not_guessed(self):
        inbox = InvitationInbox("https://mail.example.com")
        with (
            patch.object(inbox, "invitation_ids", return_value={"first", "second"}),
            patch.object(inbox.browser, "api") as mail,
            self.assertRaisesRegex(RuntimeError, "Multiple new invitations"),
        ):
            inbox.wait_for_code("developer@example.com", ORIGIN, set())
        mail.assert_not_called()


if __name__ == "__main__":
    unittest.main()
