export interface paths {
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Health
         * @description Report that the API process is up.
         */
        get: operations["read_health_api_v1_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Readiness
         * @description Check the application role can query the core schema without reading user data.
         */
        get: operations["read_readiness_api_v1_ready_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/error-reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report Error
         * @description Log only fixed categories and validated release identifiers.
         */
        post: operations["report_error_api_v1_error_reports_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Register
         * @description Require proof of address before issuing deployed credentials.
         */
        post: operations["register_api_v1_auth_register_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/verification/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resend */
        post: operations["resend_api_v1_auth_verification_request_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/verify-email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verify Email */
        post: operations["verify_email_api_v1_auth_verify_email_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Forgot Password */
        post: operations["forgot_password_api_v1_auth_password_request_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/reset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reset Password */
        post: operations["reset_password_api_v1_auth_password_reset_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/password/change": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Change Password */
        post: operations["change_password_api_v1_auth_password_change_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Login
         * @description Exchange credentials for a bearer token for API clients.
         */
        post: operations["login_api_v1_auth_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Session */
        get: operations["read_session_api_v1_auth_session_get"];
        put?: never;
        /** Open Session */
        post: operations["open_session_api_v1_auth_session_post"];
        /** Close Session */
        delete: operations["close_session_api_v1_auth_session_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/security": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Security Info */
        get: operations["security_info_api_v1_auth_security_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Session */
        delete: operations["revoke_session_api_v1_auth_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Sign Out Everywhere */
        delete: operations["sign_out_everywhere_api_v1_auth_sessions_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/mfa/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Setup Mfa */
        post: operations["setup_mfa_api_v1_auth_mfa_setup_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/mfa/enable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enable Mfa */
        post: operations["enable_mfa_api_v1_auth_mfa_enable_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/mfa/recovery-codes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Renew Recovery Codes
         * @description Only a fresh authenticator code can authorize a replacement set.
         */
        post: operations["renew_recovery_codes_api_v1_auth_mfa_recovery_codes_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/mfa/disable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Disable Mfa */
        post: operations["disable_mfa_api_v1_auth_mfa_disable_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/account/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export Account */
        get: operations["export_account_api_v1_auth_account_export_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/account/export/records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Export Records */
        post: operations["export_records_api_v1_auth_account_export_records_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/account/deletion-review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Deletion Review */
        get: operations["deletion_review_api_v1_auth_account_deletion_review_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/activity/clear": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Clear Activity */
        post: operations["clear_activity_api_v1_auth_activity_clear_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/account/delete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Delete Account */
        post: operations["delete_account_api_v1_auth_account_delete_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/account/map": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Map */
        get: operations["read_map_api_v1_account_map_get"];
        /** Save Map */
        put: operations["save_map_api_v1_account_map_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/analytics/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record Event */
        post: operations["record_event_api_v1_analytics_events_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/trial/design": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate Design */
        post: operations["generate_design_api_v1_trial_design_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Projects
         * @description List only the projects the caller belongs to.
         */
        get: operations["list_projects_api_v1_projects_get"];
        put?: never;
        /**
         * Create Project
         * @description Create a project; the creator becomes its owner.
         */
        post: operations["create_project_api_v1_projects_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/page": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Page Projects
         * @description Read a bounded page of the caller's projects, newest first.
         */
        get: operations["page_projects_api_v1_projects_page_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Project
         * @description Read one project; any member (viewer and up).
         */
        get: operations["get_project_api_v1_projects__project_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Patch Project
         * @description Edit the brief and project settings as the founder.
         */
        patch: operations["patch_project_api_v1_projects__project_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/team": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Team */
        get: operations["read_team_api_v1_projects__project_id__team_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/team/{user_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove Member */
        delete: operations["remove_member_api_v1_projects__project_id__team__user_id__delete"];
        options?: never;
        head?: never;
        /** Change Role */
        patch: operations["change_role_api_v1_projects__project_id__team__user_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pending Invitations */
        get: operations["pending_invitations_api_v1_projects__project_id__invitations_get"];
        put?: never;
        /** Invite */
        post: operations["invite_api_v1_projects__project_id__invitations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/invitations/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel Invitation */
        post: operations["cancel_invitation_api_v1_projects__project_id__invitations_cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept */
        post: operations["accept_api_v1_invitations_accept_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Requirements
         * @description List every requirement with its current version; viewers and above.
         */
        get: operations["list_requirements_api_v1_projects__project_id__requirements_get"];
        put?: never;
        /**
         * Create Requirement
         * @description Create a requirement with the next project key and its first version.
         */
        post: operations["create_requirement_api_v1_projects__project_id__requirements_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/from-trial": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Draft From Trial */
        post: operations["draft_from_trial_api_v1_projects__project_id__requirements_from_trial_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/page": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Page Requirements */
        get: operations["page_requirements_api_v1_projects__project_id__requirements_page_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/{requirement_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Requirement
         * @description Read one requirement with its current version; viewers and above.
         */
        get: operations["get_requirement_api_v1_projects__project_id__requirements__requirement_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Patch Requirement
         * @description Save a new draft from a known version without changing the review record.
         */
        patch: operations["patch_requirement_api_v1_projects__project_id__requirements__requirement_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/{requirement_id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Versions
         * @description Read the full version history, oldest first; viewers and above.
         */
        get: operations["list_versions_api_v1_projects__project_id__requirements__requirement_id__versions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/{requirement_id}/versions/{version_number}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm Version
         * @description Confirm the latest version through the existing API.
         */
        post: operations["confirm_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__confirm_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/{requirement_id}/versions/{version_number}/submit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit Version */
        post: operations["submit_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__submit_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/requirements/{requirement_id}/versions/{version_number}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Review Version
         * @description Confirm or reject the exact latest version and keep the review note.
         */
        post: operations["review_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__review_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/clarifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Clarifications */
        get: operations["list_clarifications_api_v1_projects__project_id__clarifications_get"];
        put?: never;
        /** Create Clarification */
        post: operations["create_clarification_api_v1_projects__project_id__clarifications_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/clarifications/{q_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Link Clarification */
        patch: operations["link_clarification_api_v1_projects__project_id__clarifications__q_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/clarifications/{q_id}/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resolve Clarification */
        post: operations["resolve_clarification_api_v1_projects__project_id__clarifications__q_id__resolve_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Baselines */
        get: operations["list_baselines_api_v1_projects__project_id__baselines_get"];
        put?: never;
        /** Seal Baseline */
        post: operations["seal_baseline_api_v1_projects__project_id__baselines_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines/candidate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview Baseline */
        get: operations["preview_baseline_api_v1_projects__project_id__baselines_candidate_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines/candidate/return": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Return Candidate */
        post: operations["return_candidate_api_v1_projects__project_id__baselines_candidate_return_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines/{baseline_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Baseline */
        get: operations["get_baseline_api_v1_projects__project_id__baselines__baseline_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines/{baseline_id}/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Verify Baseline */
        get: operations["verify_baseline_api_v1_projects__project_id__baselines__baseline_id__verify_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/baselines/{baseline_id}/diff": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Diff Baselines */
        get: operations["diff_baselines_api_v1_projects__project_id__baselines__baseline_id__diff_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Revisions */
        get: operations["list_revisions_api_v1_projects__project_id__architecture_revisions_get"];
        put?: never;
        /** Save Revision */
        post: operations["save_revision_api_v1_projects__project_id__architecture_revisions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/trial-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Trial Architecture Draft */
        get: operations["get_trial_architecture_draft_api_v1_projects__project_id__architecture_revisions_trial_draft_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/{revision_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Revision */
        get: operations["get_revision_api_v1_projects__project_id__architecture_revisions__revision_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/{revision_id}/coverage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Coverage */
        get: operations["get_coverage_api_v1_projects__project_id__architecture_revisions__revision_id__coverage_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/{revision_id}/test-results": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Test Results */
        get: operations["test_results_api_v1_projects__project_id__architecture_revisions__revision_id__test_results_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/{revision_id}/test-results/{test_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Record Result */
        put: operations["record_result_api_v1_projects__project_id__architecture_revisions__revision_id__test_results__test_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/architecture/revisions/{revision_id}/mermaid": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Mermaid */
        get: operations["get_mermaid_api_v1_projects__project_id__architecture_revisions__revision_id__mermaid_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/{architecture_revision_id}/share": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Share */
        get: operations["read_share_api_v1_projects__project_id__prototypes__architecture_revision_id__share_get"];
        put?: never;
        /** Share Saved Prototype */
        post: operations["share_saved_prototype_api_v1_projects__project_id__prototypes__architecture_revision_id__share_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/{architecture_revision_id}/share/{share_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Share */
        delete: operations["revoke_share_api_v1_projects__project_id__prototypes__architecture_revision_id__share__share_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/issues/{issue_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Issue */
        get: operations["read_issue_api_v1_projects__project_id__prototypes_issues__issue_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/{architecture_revision_id}/issues": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Issues */
        get: operations["list_issues_api_v1_projects__project_id__prototypes__architecture_revision_id__issues_get"];
        put?: never;
        /** Report Issue */
        post: operations["report_issue_api_v1_projects__project_id__prototypes__architecture_revision_id__issues_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/issues/{issue_id}/retests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record Retest */
        post: operations["record_retest_api_v1_projects__project_id__prototypes_issues__issue_id__retests_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/prototypes/{architecture_revision_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read */
        get: operations["read_api_v1_projects__project_id__prototypes__architecture_revision_id__get"];
        /** Save */
        put: operations["save_api_v1_projects__project_id__prototypes__architecture_revision_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/prototype-preview/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Open Preview */
        post: operations["open_preview_api_v1_prototype_preview_open_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/prototype-preview/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit Feedback */
        post: operations["submit_feedback_api_v1_prototype_preview_feedback_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/estimates/{baseline_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Baseline Estimate */
        get: operations["read_baseline_estimate_api_v1_projects__project_id__estimates__baseline_id__get"];
        /** Write Baseline Estimate */
        put: operations["write_baseline_estimate_api_v1_projects__project_id__estimates__baseline_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/audit/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Summary */
        get: operations["summary_api_v1_projects__project_id__audit_summary_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/audit/rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Rules */
        post: operations["run_rules_api_v1_projects__project_id__audit_rules_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/audit/ai": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Ai */
        post: operations["run_ai_api_v1_projects__project_id__audit_ai_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/findings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Findings */
        get: operations["list_findings_api_v1_projects__project_id__findings_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/findings/{finding_id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decide Finding */
        post: operations["decide_finding_api_v1_projects__project_id__findings__finding_id__decision_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Changes */
        get: operations["list_changes_api_v1_projects__project_id__changes_get"];
        put?: never;
        /** Create Change */
        post: operations["create_change_api_v1_projects__project_id__changes_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/page": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Page Changes */
        get: operations["page_changes_api_v1_projects__project_id__changes_page_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Change */
        get: operations["get_change_api_v1_projects__project_id__changes__change_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Change */
        patch: operations["update_change_api_v1_projects__project_id__changes__change_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Comments */
        get: operations["read_comments_api_v1_projects__project_id__changes__change_id__comments_get"];
        put?: never;
        /** Post Comment */
        post: operations["post_comment_api_v1_projects__project_id__changes__change_id__comments_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}/impact-runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Impact Runs */
        get: operations["list_impact_runs_api_v1_projects__project_id__changes__change_id__impact_runs_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}/analyze": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Analyze Change */
        post: operations["analyze_change_api_v1_projects__project_id__changes__change_id__analyze_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Review Change */
        post: operations["review_change_api_v1_projects__project_id__changes__change_id__review_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/changes/{change_id}/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Apply Change */
        post: operations["apply_change_api_v1_projects__project_id__changes__change_id__apply_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/ai/run": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run Ai Task
         * @description Run a registered AI task and store its execution and pending suggestions.
         */
        post: operations["run_ai_task_api_v1_projects__project_id__ai_run_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/ai/ideas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Latest Project Ideas
         * @description Read the most recent idea generation for this project.
         */
        get: operations["latest_project_ideas_api_v1_projects__project_id__ai_ideas_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/ai/executions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Executions
         * @description List the project's provider calls, newest first, capped at 100.
         */
        get: operations["list_executions_api_v1_projects__project_id__ai_executions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/intake": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run Intake
         * @description Extract candidates from free text and store them as pending suggestions.
         */
        post: operations["run_intake_api_v1_projects__project_id__intake_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Suggestions
         * @description List intake suggestions, newest first, optionally filtered by status.
         */
        get: operations["list_suggestions_api_v1_projects__project_id__suggestions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/suggestions/{suggestion_id}/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Accept Suggestion
         * @description Create the requirement from the candidate, optionally with edited text.
         */
        post: operations["accept_suggestion_api_v1_projects__project_id__suggestions__suggestion_id__accept_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/suggestions/{suggestion_id}/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resolve Question */
        post: operations["resolve_question_api_v1_projects__project_id__suggestions__suggestion_id__resolve_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/suggestions/{suggestion_id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reject Suggestion
         * @description Dismiss a suggestion; no requirement is created.
         */
        post: operations["reject_suggestion_api_v1_projects__project_id__suggestions__suggestion_id__reject_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/work-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read */
        get: operations["read_api_v1_projects__project_id__work_plan_get"];
        put?: never;
        /** Generate */
        post: operations["generate_api_v1_projects__project_id__work_plan_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/work-plan/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Member */
        post: operations["add_member_api_v1_projects__project_id__work_plan_members_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/work-plan/tasks/{task_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Task */
        patch: operations["update_task_api_v1_projects__project_id__work_plan_tasks__task_id__patch"];
        trace?: never;
    };
    "/api/v1/projects/{project_id}/work-plan/tasks/{task_id}/submit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit Task */
        post: operations["submit_task_api_v1_projects__project_id__work_plan_tasks__task_id__submit_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/work-plan/tasks/{task_id}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Review Task */
        post: operations["review_task_api_v1_projects__project_id__work_plan_tasks__task_id__review_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Releases */
        get: operations["list_releases_api_v1_projects__project_id__releases_get"];
        put?: never;
        /** Sign Off */
        post: operations["sign_off_api_v1_projects__project_id__releases_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{project_id}/releases/{release_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Release */
        get: operations["get_release_api_v1_projects__project_id__releases__release_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** AcceptInvitation */
        AcceptInvitation: {
            /** Code */
            code: string;
        };
        /**
         * AcceptSuggestionRequest
         * @description Body of the accept action; omit ``text`` to accept the candidate unchanged.
         */
        AcceptSuggestionRequest: {
            /** Text */
            text?: string | null;
            /** Rationale */
            rationale?: string | null;
        };
        /**
         * AcceptSuggestionResponse
         * @description The created requirement and the suggestion it came from.
         */
        AcceptSuggestionResponse: {
            requirement: components["schemas"]["RequirementResponse"];
            suggestion: components["schemas"]["SuggestionResponse"];
        };
        /** AccountExport */
        AccountExport: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Email */
            email: string;
            /** Full Name */
            full_name: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Email Verified At */
            email_verified_at: string | null;
            /** Mfa Enabled */
            mfa_enabled: boolean;
            /** Recovery Codes Left */
            recovery_codes_left: number;
            /** Saved Map */
            saved_map: {
                [key: string]: unknown;
            } | null;
            /** Map Version */
            map_version: number;
            /** Sessions */
            sessions: components["schemas"]["ExportSession"][];
            /** Invitations */
            invitations: {
                [key: string]: unknown;
            }[];
            /** Activity */
            activity: components["schemas"]["ActivityInfo"][];
        };
        /** AccountMapResponse */
        AccountMapResponse: {
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /** Version */
            version: number;
            map: components["schemas"]["MapSnapshot"] | null;
        };
        /** ActivityInfo */
        ActivityInfo: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Device */
            device: string;
            /** Used Recovery */
            used_recovery: boolean;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** AddPlanMember */
        AddPlanMember: {
            /**
             * Email
             * Format: email
             */
            email: string;
        };
        /** AddRequirement */
        AddRequirement: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            operation: "add";
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
            /**
             * Type
             * @default functional
             * @enum {string}
             */
            type: "functional" | "non_functional" | "constraint";
            /**
             * Priority
             * @default medium
             * @enum {string}
             */
            priority: "low" | "medium" | "high" | "critical";
            /** Related Version Ids */
            related_version_ids?: string[];
        };
        /** AffectedPrototypeScreen */
        AffectedPrototypeScreen: {
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Title */
            title: string;
            /** Reasons */
            reasons: string[];
        };
        /** AnalyzeChange */
        AnalyzeChange: {
            /** Expected Revision */
            expected_revision: number;
            /** Recommendation */
            recommendation?: string | null;
        };
        /** ApplyChange */
        ApplyChange: {
            /** Expected Hash */
            expected_hash: string;
        };
        /** ArchitectureConnection */
        ArchitectureConnection: {
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
            /**
             * Target Id
             * Format: uuid
             */
            target_id: string;
            /** Label */
            label: string;
        };
        /** ArchitectureModel */
        ArchitectureModel: {
            /**
             * Schema Version
             * @default 1
             * @constant
             */
            schema_version: 1;
            /** Nodes */
            nodes: components["schemas"]["ArchitectureNode"][];
            /** Connections */
            connections?: components["schemas"]["ArchitectureConnection"][];
            /** Tests */
            tests?: components["schemas"]["PlannedTest"][];
        };
        /** ArchitectureNode */
        ArchitectureNode: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /**
             * Kind
             * @enum {string}
             */
            kind: "actor" | "ui" | "service" | "module" | "datastore" | "external_system";
            /** Responsibility */
            responsibility: string;
        };
        /** AuditQuality */
        AuditQuality: {
            /** Requirement Count */
            requirement_count: number;
            /** Score */
            score: number | null;
            /** Breakdown */
            breakdown: components["schemas"]["RuleBreakdown"][];
        };
        /** AuditRunResponse */
        AuditRunResponse: {
            /**
             * Execution Id
             * Format: uuid
             */
            execution_id: string;
            /**
             * New Findings
             * @default 0
             */
            new_findings: number;
            /**
             * New Rule Findings
             * @default 0
             */
            new_rule_findings: number;
            /**
             * Discarded Findings
             * @default 0
             */
            discarded_findings: number;
            /** Recommendations */
            recommendations?: components["schemas"]["ProjectNfrRecommendation"][];
        };
        /** AuditSummary */
        AuditSummary: {
            quality: components["schemas"]["AuditQuality"];
            /** Nfr Execution Id */
            nfr_execution_id: string | null;
            /** Recommendations */
            recommendations: components["schemas"]["ProjectNfrRecommendation"][];
        };
        /** BaselineBlocker */
        BaselineBlocker: {
            /**
             * Code
             * @enum {string}
             */
            code: "project_inactive" | "requirement_unconfirmed" | "acceptance_criterion_missing" | "scope_empty" | "open_audit_finding" | "unresolved_clarification" | "scope_unchanged" | "stale_candidate" | "candidate_returned";
            /** Message */
            message: string;
            /** Requirement Key */
            requirement_key?: string | null;
            /** Finding Id */
            finding_id?: string | null;
            /** Clarification Id */
            clarification_id?: string | null;
        };
        /** BaselineCandidate */
        BaselineCandidate: {
            /** Blockers */
            blockers: string[];
            /** Blocking Reasons */
            blocking_reasons: components["schemas"]["BaselineBlocker"][];
            /** Next Version */
            next_version: number;
            manifest: components["schemas"]["BaselineManifest"];
            /** Hash */
            hash?: string | null;
            /** Review Comment */
            review_comment?: string | null;
        };
        /** BaselineChange */
        BaselineChange: {
            /**
             * Parent Baseline Id
             * Format: uuid
             */
            parent_baseline_id: string;
            /** Parent Baseline Version */
            parent_baseline_version: number;
            /** Parent Baseline Hash */
            parent_baseline_hash: string;
            /**
             * Request Id
             * Format: uuid
             */
            request_id: string;
            /** Request Number */
            request_number: number;
            /** Approved Impact Hash */
            approved_impact_hash: string;
        };
        /** BaselineComparison */
        BaselineComparison: {
            /**
             * From Baseline Id
             * Format: uuid
             */
            from_baseline_id: string;
            /** From Version */
            from_version: number;
            /**
             * To Baseline Id
             * Format: uuid
             */
            to_baseline_id: string;
            /** To Version */
            to_version: number;
            /** Differences */
            differences: components["schemas"]["BaselineDifference"][];
        };
        /** BaselineDifference */
        BaselineDifference: {
            /** Key */
            key: string;
            /**
             * Status
             * @enum {string}
             */
            status: "added" | "removed" | "changed" | "unchanged";
            /** Old Text */
            old_text: string | null;
            /** New Text */
            new_text: string | null;
            /** Old Version */
            old_version: number | null;
            /** New Version */
            new_version: number | null;
        };
        /** BaselineEstimateInputs */
        "BaselineEstimateInputs-Input": {
            /** Low Hours */
            low_hours: number | string;
            /** Expected Hours */
            expected_hours: number | string;
            /** High Hours */
            high_hours: number | string;
            /** Hourly Rate */
            hourly_rate: number | string;
            /** Currency */
            currency: string;
            /**
             * One Time Cost
             * @default 0
             */
            one_time_cost: number | string;
            /**
             * Recurring Monthly Cost
             * @default 0
             */
            recurring_monthly_cost: number | string;
            /** Weekly Capacity Hours */
            weekly_capacity_hours?: number | string | null;
            /** Assumptions */
            assumptions: string;
            /**
             * Confidence
             * @enum {string}
             */
            confidence: "low" | "medium" | "high";
            /**
             * Contingency Percent
             * @default 0
             */
            contingency_percent: number | string;
            /** Planned Start */
            planned_start?: string | null;
            /**
             * Budget In Estimate Currency
             * @default false
             */
            budget_in_estimate_currency: boolean;
        };
        /** BaselineEstimateInputs */
        "BaselineEstimateInputs-Output": {
            /** Low Hours */
            low_hours: string;
            /** Expected Hours */
            expected_hours: string;
            /** High Hours */
            high_hours: string;
            /** Hourly Rate */
            hourly_rate: string;
            /** Currency */
            currency: string;
            /**
             * One Time Cost
             * @default 0
             */
            one_time_cost: string;
            /**
             * Recurring Monthly Cost
             * @default 0
             */
            recurring_monthly_cost: string;
            /** Weekly Capacity Hours */
            weekly_capacity_hours?: string | null;
            /** Assumptions */
            assumptions: string;
            /**
             * Confidence
             * @enum {string}
             */
            confidence: "low" | "medium" | "high";
            /**
             * Contingency Percent
             * @default 0
             */
            contingency_percent: string;
            /** Planned Start */
            planned_start?: string | null;
            /**
             * Budget In Estimate Currency
             * @default false
             */
            budget_in_estimate_currency: boolean;
        };
        /** BaselineManifest */
        BaselineManifest: {
            /**
             * Schema Version
             * @default 1
             * @constant
             */
            schema_version: 1;
            /**
             * Project Id
             * Format: uuid
             */
            project_id: string;
            /** Title */
            title: string;
            /** Description */
            description: string | null;
            /** Mode */
            mode: string | null;
            /** Budget Limit */
            budget_limit: string | null;
            /** Deadline */
            deadline: string | null;
            /** Requirements */
            requirements: components["schemas"]["ScopeRequirement"][];
            /** Clarifications */
            clarifications: components["schemas"]["ScopeClarification"][];
            change?: components["schemas"]["BaselineChange"] | null;
        };
        /** BaselinePlanningResponse */
        BaselinePlanningResponse: {
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Baseline Version */
            baseline_version: number;
            /** Baseline Hash */
            baseline_hash: string;
            estimate: components["schemas"]["SavedBaselineEstimate"] | null;
            feasibility: components["schemas"]["FeasibilityEvidence"];
        };
        /** BaselineResponse */
        BaselineResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Version */
            version: number;
            /** Hash */
            hash: string;
            manifest: components["schemas"]["BaselineManifest"] | null;
            /** Sealed By Id */
            sealed_by_id: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** BaselineVerification */
        BaselineVerification: {
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /**
             * Status
             * @enum {string}
             */
            status: "verified" | "mismatch" | "unavailable";
            /** Valid */
            valid: boolean;
            /** Manifest Hash */
            manifest_hash: string;
            /** Computed Hash */
            computed_hash?: string | null;
            /** Reasons */
            reasons?: string[];
        };
        /** BrowserReport */
        BrowserReport: {
            /**
             * Area
             * @enum {string}
             */
            area: "public" | "sign-in" | "account" | "projects" | "shared" | "other";
            /**
             * Category
             * @enum {string}
             */
            category: "asset" | "render" | "network" | "route";
            /** Release */
            release: string;
        };
        /** CancelInvitation */
        CancelInvitation: {
            /**
             * Email
             * Format: email
             */
            email: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** ChangePage */
        ChangePage: {
            /** Items */
            items: components["schemas"]["ChangeSummary"][];
            /** Next Cursor */
            next_cursor: string | null;
        };
        /** ChangePassword */
        ChangePassword: {
            /** Password */
            password: string;
            /** Mfa Code */
            mfa_code?: string | null;
            /** New Password */
            new_password: string;
        };
        /** ChangeProposal */
        "ChangeProposal-Input": {
            /** Title */
            title: string;
            /** Rationale */
            rationale: string;
            /** Operations */
            operations: (components["schemas"]["AddRequirement"] | components["schemas"]["EditRequirement"] | components["schemas"]["RemoveRequirement"])[];
            estimate?: components["schemas"]["EstimateInputs-Input"] | null;
        };
        /** ChangeProposal */
        "ChangeProposal-Output": {
            /** Title */
            title: string;
            /** Rationale */
            rationale: string;
            /** Operations */
            operations: (components["schemas"]["AddRequirement"] | components["schemas"]["EditRequirement"] | components["schemas"]["RemoveRequirement"])[];
            estimate?: components["schemas"]["EstimateInputs-Output"] | null;
        };
        /** ChangeResponse */
        ChangeResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Number */
            number: number;
            /** Revision */
            revision: number;
            /** Description */
            description: string;
            /**
             * Source Baseline Id
             * Format: uuid
             */
            source_baseline_id: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Result Baseline Id */
            result_baseline_id: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "draft" | "analyzed" | "approved" | "rejected" | "applied";
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            proposal: components["schemas"]["ChangeProposal-Output"];
            current_run: components["schemas"]["RunResponse"] | null;
            /** Stale Reason */
            stale_reason: string | null;
            prototype_issue?: components["schemas"]["PrototypeIssueState"] | null;
        };
        /** ChangeSummary */
        ChangeSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Number */
            number: number;
            /** Revision */
            revision: number;
            /** Description */
            description: string;
            /**
             * Source Baseline Id
             * Format: uuid
             */
            source_baseline_id: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Result Baseline Id */
            result_baseline_id: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "draft" | "analyzed" | "approved" | "rejected" | "applied";
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** ClarificationCreate */
        ClarificationCreate: {
            /** Requirement Id */
            requirement_id?: string | null;
            /** Question */
            question: string;
            /**
             * Blocking
             * @default true
             */
            blocking: boolean;
        };
        /** ClarificationLink */
        ClarificationLink: {
            /** Requirement Id */
            requirement_id: string | null;
        };
        /** ClarificationResolve */
        ClarificationResolve: {
            /** Answer */
            answer: string;
        };
        /** ClarificationResponse */
        ClarificationResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Project Id
             * Format: uuid
             */
            project_id: string;
            /** Requirement Id */
            requirement_id: string | null;
            /** Source Suggestion Id */
            source_suggestion_id: string | null;
            /** Question */
            question: string;
            /** Blocking */
            blocking: boolean;
            /** Blocking Context */
            blocking_context: string | null;
            /**
             * Status
             * @enum {string}
             */
            status: "open" | "resolved" | "dismissed";
            /** Answer */
            answer: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Created By Id */
            created_by_id: string | null;
            /** Resolved At */
            resolved_at: string | null;
            /** Resolved By Id */
            resolved_by_id: string | null;
        };
        /** CommentRequest */
        CommentRequest: {
            /** Body */
            body: string;
        };
        /** CommentResponse */
        CommentResponse: {
            /** Body */
            body: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Author */
            author: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** ConfirmPassword */
        ConfirmPassword: {
            /** Password */
            password: string;
            /** Mfa Code */
            mfa_code?: string | null;
        };
        /** CoverageResponse */
        CoverageResponse: {
            /**
             * Revision Id
             * Format: uuid
             */
            revision_id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Test Covered Count */
            test_covered_count: number;
            /** Requirement Count */
            requirement_count: number;
            /** Requirements */
            requirements: components["schemas"]["RequirementCoverage"][];
        };
        /** CreatePrototypeShare */
        CreatePrototypeShare: {
            /** Prototype Revision */
            prototype_revision: number;
        };
        /** DecisionResponse */
        DecisionResponse: {
            /**
             * Reviewer Id
             * Format: uuid
             */
            reviewer_id: string;
            /**
             * Decision
             * @enum {string}
             */
            decision: "approved" | "rejected";
            /** Note */
            note: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** DeleteAccount */
        DeleteAccount: {
            /** Password */
            password: string;
            /** Mfa Code */
            mfa_code?: string | null;
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /**
             * Confirmation
             * @constant
             */
            confirmation: "DELETE";
            /** Successors */
            successors: {
                [key: string]: string | null;
            };
        };
        /** DeletionReview */
        DeletionReview: {
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /** Email */
            email: string;
            /** Mfa Enabled */
            mfa_enabled: boolean;
            /** Owned */
            owned: components["schemas"]["OwnedProject"][];
            /** Joined Count */
            joined_count: number;
        };
        /** EditRequirement */
        EditRequirement: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            operation: "edit";
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
        };
        /** EmailRequest */
        EmailRequest: {
            /**
             * Email
             * Format: email
             */
            email: string;
        };
        /** EnableMFA */
        EnableMFA: {
            /** Setup */
            setup: string;
            /** Code */
            code: string;
        };
        /** EstimateInputs */
        "EstimateInputs-Input": {
            /** Low Hours */
            low_hours: number | string;
            /** Expected Hours */
            expected_hours: number | string;
            /** High Hours */
            high_hours: number | string;
            /** Hourly Rate */
            hourly_rate: number | string;
            /** Currency */
            currency: string;
            /**
             * One Time Cost
             * @default 0
             */
            one_time_cost: number | string;
            /**
             * Recurring Monthly Cost
             * @default 0
             */
            recurring_monthly_cost: number | string;
            /** Weekly Capacity Hours */
            weekly_capacity_hours?: number | string | null;
        };
        /** EstimateInputs */
        "EstimateInputs-Output": {
            /** Low Hours */
            low_hours: string;
            /** Expected Hours */
            expected_hours: string;
            /** High Hours */
            high_hours: string;
            /** Hourly Rate */
            hourly_rate: string;
            /** Currency */
            currency: string;
            /**
             * One Time Cost
             * @default 0
             */
            one_time_cost: string;
            /**
             * Recurring Monthly Cost
             * @default 0
             */
            recurring_monthly_cost: string;
            /** Weekly Capacity Hours */
            weekly_capacity_hours?: string | null;
        };
        /** EstimateRange */
        EstimateRange: {
            /** Low */
            low: string;
            /** Expected */
            expected: string;
            /** High */
            high: string;
        };
        /** Event */
        Event: {
            /**
             * Event
             * @enum {string}
             */
            event: "home_viewed" | "trial_viewed" | "trial_audit_run" | "trial_impact_viewed" | "project_created" | "map_opened" | "map_local_save_succeeded" | "map_local_save_failed" | "map_account_save_started" | "map_account_save_succeeded" | "map_account_save_failed" | "guided_project_creation_started" | "onboarding_checklist_viewed" | "onboarding_checklist_dismissed" | "onboarding_tour_started" | "onboarding_tour_dismissed" | "onboarding_tour_completed" | "onboarding_step_opened";
        };
        /**
         * ExecutionResponse
         * @description One recorded provider call.
         */
        ExecutionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Project Id */
            project_id: string | null;
            /** Task */
            task: string | null;
            /** Model */
            model: string;
            /** Prompt Version */
            prompt_version: string | null;
            /** Input Hash */
            input_hash: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** ExportCursor */
        ExportCursor: {
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /**
             * After
             * @default
             */
            after: string;
        };
        /** ExportPage */
        ExportPage: {
            /** Records */
            records: {
                [key: string]: unknown;
            }[];
            /** Next Cursor */
            next_cursor: string | null;
        };
        /** ExportSession */
        ExportSession: {
            /** Device */
            device: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
        };
        /** FeasibilityEvidence */
        FeasibilityEvidence: {
            /** Architecture Revision */
            architecture_revision: number | null;
            /** Requirement Count */
            requirement_count: number;
            /** Missing Component Keys */
            missing_component_keys: string[];
            /** Missing Test Keys */
            missing_test_keys: string[];
            /** Open Question Count */
            open_question_count: number;
            /** Open Blocking Question Count */
            open_blocking_question_count: number;
            /** Budget Limit */
            budget_limit: string | null;
            /**
             * Budget Status
             * @enum {string}
             */
            budget_status: "not_checked" | "within_budget" | "high_over_budget" | "expected_over_budget";
            /** Deadline */
            deadline: string | null;
            /**
             * Schedule Status
             * @enum {string}
             */
            schedule_status: "not_checked" | "within_deadline" | "high_over_deadline" | "expected_over_deadline";
        };
        /** FindingDecision */
        FindingDecision: {
            /**
             * Decision
             * @enum {string}
             */
            decision: "accept" | "dismiss" | "apply_rewrite";
            /** Reason */
            reason?: string | null;
        };
        /** FindingDecisionResponse */
        FindingDecisionResponse: {
            finding: components["schemas"]["FindingResponse"];
            new_version?: components["schemas"]["RequirementVersionResponse"] | null;
        };
        /** FindingResponse */
        FindingResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Requirement Id
             * Format: uuid
             */
            requirement_id: string;
            /** Requirement Key */
            requirement_key: string;
            /**
             * Requirement Version Id
             * Format: uuid
             */
            requirement_version_id: string;
            /** Version Number */
            version_number: number;
            /** Is Current */
            is_current: boolean;
            /** Type */
            type: string;
            /**
             * Severity
             * @enum {string}
             */
            severity: "low" | "medium" | "high" | "critical";
            /**
             * Origin
             * @enum {string}
             */
            origin: "rule" | "ai";
            /**
             * Status
             * @enum {string}
             */
            status: "open" | "accepted" | "dismissed" | "applied";
            /** Evidence */
            evidence: string | null;
            /** Suggestion */
            suggestion: string | null;
            /** Confidence */
            confidence: number | null;
            /** Ears Rewrite */
            ears_rewrite: string | null;
            /** Execution Id */
            execution_id: string | null;
            /** Decision Reason */
            decision_reason: string | null;
            /** Decided By Id */
            decided_by_id: string | null;
            /** Decided At */
            decided_at: string | null;
            /** Applied Version Id */
            applied_version_id: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** GuestPrototypeFeedback */
        GuestPrototypeFeedback: {
            /**
             * Token
             * Format: uuid
             */
            token: string;
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /**
         * HealthResponse
         * @description Shape of the health response.
         */
        HealthResponse: {
            /** Status */
            status: string;
            /** Service */
            service: string;
        };
        /** IdeaEvent */
        IdeaEvent: {
            /**
             * Event
             * @enum {string}
             */
            event: "idea_viewed" | "idea_editable_brief_opened" | "idea_brief_started";
            /** Idea */
            idea: string;
        };
        /** ImpactEstimate */
        ImpactEstimate: {
            hours: components["schemas"]["EstimateRange"];
            one_time_cost: components["schemas"]["EstimateRange"];
            /** Recurring Monthly Cost */
            recurring_monthly_cost: string;
            /** Currency */
            currency: string;
            elapsed_weeks: components["schemas"]["EstimateRange"] | null;
        };
        /** ImpactPath */
        ImpactPath: {
            /**
             * Artifact Type
             * @enum {string}
             */
            artifact_type: "component" | "test" | "connection";
            /** Artifact Id */
            artifact_id: string;
            /** Name */
            name: string;
            /**
             * Reach
             * @enum {string}
             */
            reach: "direct" | "transitive" | "related";
            /** Path */
            path: string[];
        };
        /** ImpactSnapshot */
        ImpactSnapshot: {
            /**
             * Schema Version
             * @default 1
             * @constant
             */
            schema_version: 1;
            /**
             * Change Request Id
             * Format: uuid
             */
            change_request_id: string;
            /** Proposal Revision */
            proposal_revision: number;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Baseline Version */
            baseline_version: number;
            /** Baseline Hash */
            baseline_hash: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Architecture Number */
            architecture_number: number;
            /** Graph Hash */
            graph_hash: string;
            proposal: components["schemas"]["ChangeProposal-Output"];
            /** Working Versions */
            working_versions: components["schemas"]["WorkingVersion"][];
            /** Differences */
            differences: components["schemas"]["ProposedDifference"][];
            /** Impacts */
            impacts: components["schemas"]["ImpactPath"][];
            /** Coverage Gaps */
            coverage_gaps: string[];
            estimate: components["schemas"]["ImpactEstimate"] | null;
            prototype?: components["schemas"]["PrototypeImpact"] | null;
            /** Recommendation */
            recommendation?: string | null;
        };
        /**
         * IntakeRequest
         * @description Body of POST /projects/{project_id}/intake.
         */
        IntakeRequest: {
            /** Text */
            text: string;
        };
        /**
         * IntakeResponse
         * @description The extraction run, its checked output and the suggestions it stored.
         */
        IntakeResponse: {
            execution: components["schemas"]["ExecutionResponse"];
            /** Output */
            output: {
                [key: string]: unknown;
            };
            /** Suggestions */
            suggestions: components["schemas"]["SuggestionResponse"][];
        };
        /** InviteRequest */
        InviteRequest: {
            /**
             * Role
             * @enum {string}
             */
            role: "viewer" | "editor" | "developer" | "approver";
            /**
             * Email
             * Format: email
             */
            email: string;
        };
        /**
         * LoginRequest
         * @description Body of POST /auth/login.
         */
        LoginRequest: {
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Password */
            password: string;
            /** Mfa Code */
            mfa_code?: string | null;
        };
        /** MapComponent */
        MapComponent: {
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /**
             * Kind
             * @enum {string}
             */
            kind: "actor" | "ui" | "service" | "module" | "datastore" | "external_system";
            /** Responsibility */
            responsibility: string;
        };
        /** MapConnection */
        MapConnection: {
            /** Source Id */
            source_id: string;
            /** Target Id */
            target_id: string;
            /** Label */
            label: string;
        };
        /** MapPosition */
        MapPosition: {
            /** X */
            x: number;
            /** Z */
            z: number;
        };
        /** MapSnapshot */
        MapSnapshot: {
            /**
             * Schema Version
             * @default 1
             * @constant
             */
            schema_version: 1;
            /** Nodes */
            nodes: components["schemas"]["MapComponent"][];
            /** Connections */
            connections: components["schemas"]["MapConnection"][];
            /** Tests */
            tests: components["schemas"]["MapTest"][];
            /** Layout */
            layout: {
                [key: string]: components["schemas"]["MapPosition"];
            };
        };
        /** MapTest */
        MapTest: {
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Procedure */
            procedure: string;
            /** Expected Result */
            expected_result: string;
        };
        /** NewChange */
        NewChange: {
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            proposal: components["schemas"]["ChangeProposal-Input"];
            /** Prototype Issue Id */
            prototype_issue_id?: string | null;
        };
        /** NfrRecommendation */
        NfrRecommendation: {
            /**
             * Category
             * @enum {string}
             */
            category: "security" | "performance" | "availability" | "accessibility" | "privacy" | "backup" | "audit_trail" | "device_support";
            /** Gap */
            gap: string;
            /** Suggestion */
            suggestion: string;
            /**
             * Provenance
             * @default recommendation
             * @constant
             */
            provenance: "recommendation";
        };
        /** OpenPrototypeShare */
        OpenPrototypeShare: {
            /**
             * Token
             * Format: uuid
             */
            token: string;
        };
        /** OwnedProject */
        OwnedProject: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Teammates */
            teammates: components["schemas"]["Teammate"][];
        };
        /** PendingInvitation */
        PendingInvitation: {
            /**
             * Role
             * @enum {string}
             */
            role: "viewer" | "editor" | "developer" | "approver";
            /**
             * Email
             * Format: email
             */
            email: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
        };
        /** PilotEvent */
        PilotEvent: {
            /**
             * Event
             * @enum {string}
             */
            event: "pilot_demo_opened" | "pilot_demo_toggled" | "pilot_project_created" | "pilot_first_baseline_sealed" | "pilot_first_impact_opened" | "pilot_first_impact_reviewed" | "pilot_change_summary_copied";
            /**
             * Pilot Run
             * Format: uuid4
             */
            pilot_run: string;
        };
        /** PlanComponent */
        PlanComponent: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Responsibility */
            responsibility: string;
        };
        /** PlanDetail */
        PlanDetail: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            source: components["schemas"]["PlanSource"];
            snapshot: components["schemas"]["PlanSnapshot"];
            /** Tasks */
            tasks: components["schemas"]["TaskResponse"][];
        };
        /** PlanMember */
        PlanMember: {
            /**
             * User Id
             * Format: uuid
             */
            user_id: string;
            /** Email */
            email: string;
            /** Full Name */
            full_name: string | null;
            /** Role */
            role: string;
        };
        /** PlanRequirement */
        PlanRequirement: {
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Key */
            key: string;
            /** Version Number */
            version_number: number;
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
        };
        /** PlanScreen */
        PlanScreen: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Body */
            body: string | null;
        };
        /** PlanSnapshot */
        PlanSnapshot: {
            source: components["schemas"]["PlanSource"];
            /** Requirements */
            requirements: components["schemas"]["PlanRequirement"][];
            /** Screens */
            screens: components["schemas"]["PlanScreen"][];
            /** Components */
            components: components["schemas"]["PlanComponent"][];
        };
        /** PlanSource */
        PlanSource: {
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Baseline Version */
            baseline_version: number;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Architecture Number */
            architecture_number: number;
            /** Prototype Revision */
            prototype_revision: number;
        };
        /** PlanSummary */
        PlanSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            source: components["schemas"]["PlanSource"];
        };
        /** PlanWorkspace */
        PlanWorkspace: {
            latest_source: components["schemas"]["PlanSource"] | null;
            /** Blocker */
            blocker: ("baseline" | "architecture") | null;
            /** Baseline Id */
            baseline_id: string | null;
            selected: components["schemas"]["PlanDetail"] | null;
            /** Plans */
            plans: components["schemas"]["PlanSummary"][];
            /** Members */
            members: components["schemas"]["PlanMember"][];
            /**
             * Current User Id
             * Format: uuid
             */
            current_user_id: string;
            release_readiness: components["schemas"]["ReleaseReadiness"];
        };
        /** PlannedTest */
        PlannedTest: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Procedure */
            procedure: string;
            /** Expected Result */
            expected_result: string;
        };
        /** PrivacyConfirmation */
        PrivacyConfirmation: {
            /** Password */
            password: string;
            /** Mfa Code */
            mfa_code?: string | null;
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
        };
        /**
         * ProjectCreateRequest
         * @description Body of POST /projects.
         */
        ProjectCreateRequest: {
            /** Title */
            title: string;
            /** Description */
            description?: string | null;
            /** Budget Limit */
            budget_limit?: number | string | null;
            /** Deadline */
            deadline?: string | null;
            /**
             * Ai Enabled
             * @default true
             */
            ai_enabled: boolean;
            trial_design?: components["schemas"]["ProjectTrialDesign"] | null;
            /** Initial Requirements */
            initial_requirements?: components["schemas"]["RequirementCreateRequest"][];
        };
        /** ProjectDetail */
        ProjectDetail: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Status */
            status: string;
            /** Released At */
            released_at?: string | null;
            /** Budget Limit */
            budget_limit: string | null;
            /** Deadline */
            deadline: string | null;
            /** Ai Enabled */
            ai_enabled: boolean;
            /** Description */
            description: string | null;
            /** Role */
            role: string;
            trial_design?: components["schemas"]["ProjectTrialDesign"] | null;
            /**
             * Workflow Stage
             * @enum {string}
             */
            workflow_stage: "Draft" | "In analysis" | "In review" | "Baselined" | "In build" | "Change review";
            next_action: components["schemas"]["ProjectNextAction"];
        };
        /** ProjectIdea */
        ProjectIdea: {
            /** Title */
            title: string;
            /** Problem */
            problem: string;
            /** Workflow */
            workflow: string[];
            /** Pilot */
            pilot: string;
            /** Basis */
            basis: string;
        };
        /** ProjectIdeaOutput */
        ProjectIdeaOutput: {
            /** Items */
            items: components["schemas"]["ProjectIdea"][];
        };
        /** ProjectIdeaRun */
        ProjectIdeaRun: {
            execution: components["schemas"]["ExecutionResponse"];
            output: components["schemas"]["ProjectIdeaOutput"];
        };
        /**
         * ProjectListItem
         * @description Fields shown in the project list.
         */
        ProjectListItem: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Status */
            status: string;
            /** Released At */
            released_at?: string | null;
            /** Budget Limit */
            budget_limit: string | null;
            /** Deadline */
            deadline: string | null;
            /** Ai Enabled */
            ai_enabled: boolean;
        };
        /** ProjectNextAction */
        ProjectNextAction: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "prepare_scope" | "review_requirements" | "resolve_clarification" | "review_audit" | "seal_scope" | "review_architecture" | "draft_change" | "analyze_change" | "review_change" | "share_change";
            /** Change Id */
            change_id?: string | null;
        };
        /** ProjectNfrRecommendation */
        ProjectNfrRecommendation: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            recommendation: components["schemas"]["NfrRecommendation"];
        };
        /** ProjectPage */
        ProjectPage: {
            /** Items */
            items: components["schemas"]["ProjectListItem"][];
            /** Next Cursor */
            next_cursor: string | null;
        };
        /**
         * ProjectPatchRequest
         * @description Body of PATCH /projects/{project_id}: only the fields present change.
         */
        ProjectPatchRequest: {
            /** Title */
            title?: string | null;
            /** Description */
            description?: string | null;
            /** Budget Limit */
            budget_limit?: number | string | null;
            /** Deadline */
            deadline?: string | null;
            /** Ai Enabled */
            ai_enabled?: boolean | null;
        };
        /**
         * ProjectResponse
         * @description A project as seen by the API.
         */
        ProjectResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Status */
            status: string;
            /** Released At */
            released_at?: string | null;
            /** Budget Limit */
            budget_limit: string | null;
            /** Deadline */
            deadline: string | null;
            /** Ai Enabled */
            ai_enabled: boolean;
            /** Description */
            description: string | null;
        };
        /**
         * ProjectTrialDesign
         * @description Planning snapshot captured from the browser trial at project creation.
         */
        ProjectTrialDesign: {
            /**
             * Version
             * @constant
             */
            version: 1;
            /** Goal */
            goal: string;
            /** Users */
            users: string[];
            /** Success Check */
            success_check: string | null;
            /** Workflow */
            workflow: components["schemas"]["TrialWorkflowStep"][];
            review?: components["schemas"]["TrialDesignReview"] | null;
        };
        /** ProposedDifference */
        ProposedDifference: {
            /**
             * Operation
             * @enum {string}
             */
            operation: "add" | "edit" | "remove";
            /** Key */
            key: string | null;
            /** Before */
            before: string | null;
            /** After */
            after: string | null;
            /** Criterion Before */
            criterion_before: string | null;
            /** Criterion After */
            criterion_after: string | null;
        };
        /** PrototypeAction */
        PrototypeAction: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Label */
            label: string;
            /**
             * Target Screen Id
             * Format: uuid
             */
            target_screen_id: string;
        };
        /** PrototypeImpact */
        PrototypeImpact: {
            issue: components["schemas"]["PrototypeIssueSummary"];
            /** Screens */
            screens: components["schemas"]["AffectedPrototypeScreen"][];
        };
        /** PrototypeInput */
        PrototypeInput: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Label */
            label: string;
            /**
             * Kind
             * @default text
             * @enum {string}
             */
            kind: "text" | "email" | "number" | "date";
            /**
             * Required
             * @default false
             */
            required: boolean;
        };
        /** PrototypeIssueDetail */
        PrototypeIssueDetail: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Screen Title */
            screen_title: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Component Ids */
            component_ids: string[];
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Change Id */
            change_id: string | null;
            /**
             * Guest Feedback
             * @default false
             */
            guest_feedback: boolean;
            /** Result Baseline Id */
            result_baseline_id?: string | null;
            latest_retest?: components["schemas"]["PrototypeRetestSummary"] | null;
            model: components["schemas"]["PrototypeModel"];
        };
        /** PrototypeIssueState */
        PrototypeIssueState: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Screen Title */
            screen_title: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Component Ids */
            component_ids: string[];
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Change Id */
            change_id: string | null;
            /**
             * Guest Feedback
             * @default false
             */
            guest_feedback: boolean;
            /** Result Baseline Id */
            result_baseline_id?: string | null;
            latest_retest?: components["schemas"]["PrototypeRetestSummary"] | null;
        };
        /** PrototypeIssueSummary */
        PrototypeIssueSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Screen Title */
            screen_title: string;
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Component Ids */
            component_ids: string[];
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Change Id */
            change_id: string | null;
            /**
             * Guest Feedback
             * @default false
             */
            guest_feedback: boolean;
        };
        /** PrototypeModel */
        PrototypeModel: {
            /**
             * Start Screen Id
             * Format: uuid
             */
            start_screen_id: string;
            /** Screens */
            screens: components["schemas"]["PrototypeScreen"][];
        };
        /** PrototypeResponse */
        PrototypeResponse: {
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Revision */
            revision: number;
            model: components["schemas"]["PrototypeModel"];
        };
        /** PrototypeRetestSummary */
        PrototypeRetestSummary: {
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /** Screen Path */
            screen_path: string[];
            /**
             * Outcome
             * @enum {string}
             */
            outcome: "passed" | "failed";
            /** Note */
            note?: string | null;
            /**
             * Tested By Id
             * Format: uuid
             */
            tested_by_id: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** PrototypeScreen */
        PrototypeScreen: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Body */
            body?: string | null;
            /** Component Ids */
            component_ids?: string[];
            /** Requirement Version Ids */
            requirement_version_ids?: string[];
            /** Inputs */
            inputs?: components["schemas"]["PrototypeInput"][];
            /** Actions */
            actions?: components["schemas"]["PrototypeAction"][];
        };
        /** PrototypeShareSummary */
        PrototypeShareSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
        };
        /** RecordPrototypeRetest */
        RecordPrototypeRetest: {
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Prototype Revision */
            prototype_revision: number;
            /** Screen Path */
            screen_path: string[];
            /**
             * Outcome
             * @enum {string}
             */
            outcome: "passed" | "failed";
            /** Note */
            note?: string | null;
        };
        /**
         * RegisterRequest
         * @description Body of POST /auth/register.
         */
        RegisterRequest: {
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Password */
            password: string;
            /** Full Name */
            full_name?: string | null;
        };
        /** ReleaseBlocker */
        ReleaseBlocker: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "baseline" | "architecture" | "plan" | "task" | "audit" | "clarification" | "change" | "issue";
            /** Message */
            message: string;
            /** Target Id */
            target_id?: string | null;
            /** Baseline Id */
            baseline_id?: string | null;
            /** Architecture Revision Id */
            architecture_revision_id?: string | null;
            /** Task Status */
            task_status?: ("todo" | "in_progress" | "submitted" | "changes_requested" | "approved") | null;
        };
        /** ReleaseDetail */
        ReleaseDetail: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Plan Id
             * Format: uuid
             */
            plan_id: string;
            /** Number */
            number: number;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            source: components["schemas"]["PlanSource"];
            approver: components["schemas"]["ReleasePerson"];
            /** Summary */
            summary: string;
            snapshot: components["schemas"]["ReleaseSnapshot"];
        };
        /** ReleasePerson */
        ReleasePerson: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Full Name */
            full_name: string | null;
            /** Email */
            email: string;
        };
        /** ReleaseReadiness */
        ReleaseReadiness: {
            /** Plan Id */
            plan_id: string | null;
            /** Approved Tasks */
            approved_tasks: number;
            /** Total Tasks */
            total_tasks: number;
            /** Blockers */
            blockers: components["schemas"]["ReleaseBlocker"][];
        };
        /** ReleaseSnapshot */
        ReleaseSnapshot: {
            /** Project Title */
            project_title: string;
            source: components["schemas"]["PlanSource"];
            /** Baseline Hash */
            baseline_hash: string;
            /** Architecture Hash */
            architecture_hash: string;
            architecture: components["schemas"]["ArchitectureModel"];
            prototype: components["schemas"]["PrototypeModel"];
            /** Requirements */
            requirements: components["schemas"]["ReleasedRequirement"][];
            /** Tasks */
            tasks: components["schemas"]["TaskResponse"][];
            /** People */
            people: components["schemas"]["ReleasePerson"][];
            approver: components["schemas"]["ReleasePerson"];
            /** Approver Role */
            approver_role: string;
        };
        /** ReleaseSummary */
        ReleaseSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Plan Id
             * Format: uuid
             */
            plan_id: string;
            /** Number */
            number: number;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            source: components["schemas"]["PlanSource"];
            approver: components["schemas"]["ReleasePerson"];
        };
        /** ReleasedRequirement */
        ReleasedRequirement: {
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Key */
            key: string;
            /** Version Number */
            version_number: number;
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
            /** Verified Task Ids */
            verified_task_ids: string[];
        };
        /** RemoveRequirement */
        RemoveRequirement: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            operation: "remove";
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
        };
        /** ReportPrototypeIssue */
        ReportPrototypeIssue: {
            /** Prototype Revision */
            prototype_revision: number;
            /**
             * Screen Id
             * Format: uuid
             */
            screen_id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
        };
        /** ReportReceipt */
        ReportReceipt: {
            /** Support Id */
            support_id: string;
        };
        /** RequirementCoverage */
        RequirementCoverage: {
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Key */
            key: string;
            /** Version Number */
            version_number: number;
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
            /** Components */
            components: components["schemas"]["TraceArtifactRef"][];
            /** Planned Tests */
            planned_tests: components["schemas"]["TraceArtifactRef"][];
        };
        /**
         * RequirementCreateRequest
         * @description Body of POST /projects/{project_id}/requirements.
         */
        RequirementCreateRequest: {
            /** Text */
            text: string;
            /**
             * Type
             * @enum {string}
             */
            type: "functional" | "non_functional" | "constraint";
            /**
             * Priority
             * @default medium
             * @enum {string}
             */
            priority: "low" | "medium" | "high" | "critical";
            /**
             * Provenance
             * @default human
             * @enum {string}
             */
            provenance: "human" | "ai" | "imported";
            /** Source */
            source?: string | null;
            /** Rationale */
            rationale?: string | null;
            /** Quality Score */
            quality_score?: number | null;
            /**
             * Validation Status
             * @default unvalidated
             * @enum {string}
             */
            validation_status: "unvalidated" | "confirmed" | "rejected";
            /** Acceptance Criterion */
            acceptance_criterion?: string | null;
        };
        /** RequirementPage */
        RequirementPage: {
            /** Items */
            items: components["schemas"]["RequirementResponse"][];
            /** Next Cursor */
            next_cursor: string | null;
            /** Active Count */
            active_count: number;
            /** Pending Count */
            pending_count: number;
            /** Next Pending Ids */
            next_pending_ids: string[];
        };
        /**
         * RequirementPatchRequest
         * @description Body of PATCH /requirements/{requirement_id}: only the fields present change.
         *
         *     Any wording field present appends a new version; the requirement row itself
         *     keeps its key and only its classification fields move.
         */
        RequirementPatchRequest: {
            /** Expected Version */
            expected_version?: number | null;
            /** Text */
            text?: string | null;
            /** Type */
            type?: ("functional" | "non_functional" | "constraint") | null;
            /** Priority */
            priority?: ("low" | "medium" | "high" | "critical") | null;
            /** Current Status */
            current_status?: ("draft" | "in_review" | "approved" | "rejected" | "superseded") | null;
            /** Provenance */
            provenance?: ("human" | "ai" | "imported") | null;
            /** Rationale */
            rationale?: string | null;
            /** Quality Score */
            quality_score?: number | null;
            /** Validation Status */
            validation_status?: ("unvalidated" | "confirmed" | "rejected") | null;
            /** Acceptance Criterion */
            acceptance_criterion?: string | null;
        };
        /**
         * RequirementResponse
         * @description A requirement with its newest version.
         */
        RequirementResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Project Id
             * Format: uuid
             */
            project_id: string;
            /** Key */
            key: string;
            /** Type */
            type: string;
            /** Priority */
            priority: string;
            /** Current Status */
            current_status: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            current_version: components["schemas"]["RequirementVersionResponse"];
            /** Rule Quality Score */
            rule_quality_score?: number | null;
            /** Checks */
            checks?: string[];
        };
        /** RequirementReviewRequest */
        RequirementReviewRequest: {
            /**
             * Decision
             * @enum {string}
             */
            decision: "confirmed" | "rejected";
            /** Note */
            note?: string | null;
        };
        /**
         * RequirementVersionResponse
         * @description One immutable version of a requirement.
         */
        RequirementVersionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Requirement Id
             * Format: uuid
             */
            requirement_id: string;
            /** Version Number */
            version_number: number;
            /** Text */
            text: string;
            /** Source */
            source: string | null;
            /** Provenance */
            provenance: string;
            /** Quality Score */
            quality_score: number | null;
            /** Validation Status */
            validation_status: string;
            /** Rationale */
            rationale: string | null;
            /** Acceptance Criterion */
            acceptance_criterion: string | null;
            /** Reviewed Version Id */
            reviewed_version_id: string | null;
            /** Review Note */
            review_note: string | null;
            /** Created By Id */
            created_by_id: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** ResetPassword */
        ResetPassword: {
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Code */
            code: string;
            /** New Password */
            new_password: string;
            /** Mfa Code */
            mfa_code?: string | null;
        };
        /** ResolveQuestionRequest */
        ResolveQuestionRequest: {
            /** Answer */
            answer: string;
        };
        /** ReturnBaselineRequest */
        ReturnBaselineRequest: {
            /** Expected Hash */
            expected_hash: string;
            /** Expected Baseline Version */
            expected_baseline_version: number;
            /** Note */
            note: string;
        };
        /** ReviewChange */
        ReviewChange: {
            /** Expected Hash */
            expected_hash: string;
            /**
             * Decision
             * @enum {string}
             */
            decision: "approved" | "rejected";
            /** Note */
            note?: string | null;
        };
        /** ReviewTask */
        ReviewTask: {
            /** Expected Revision */
            expected_revision: number;
            /**
             * Decision
             * @enum {string}
             */
            decision: "approved" | "changes_requested";
            /** Checked Version Ids */
            checked_version_ids?: string[];
            /**
             * Verified Result
             * @default false
             */
            verified_result: boolean;
            /** Note */
            note?: string | null;
        };
        /** RevisionResponse */
        RevisionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Number */
            number: number;
            /** Hash */
            hash: string;
            /**
             * Reviewed By Id
             * Format: uuid
             */
            reviewed_by_id: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            model: components["schemas"]["ArchitectureModel"];
        };
        /** RevisionSummary */
        RevisionSummary: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Number */
            number: number;
            /** Hash */
            hash: string;
            /**
             * Reviewed By Id
             * Format: uuid
             */
            reviewed_by_id: string;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** RuleBreakdown */
        RuleBreakdown: {
            /**
             * Criterion
             * @enum {string}
             */
            criterion: "ambiguity" | "atomicity" | "testability" | "completeness" | "consistency" | "duplication" | "nfr_coverage" | "feasibility_signal" | "provenance";
            /** Weight */
            weight: number;
            /** Checked */
            checked: number;
            /** Passed */
            passed: number;
        };
        /** RuleRunResponse */
        RuleRunResponse: {
            /** New Findings */
            new_findings: number;
        };
        /** RunAuditRequest */
        RunAuditRequest: {
            /** Requirement Version Id */
            requirement_version_id?: string | null;
        };
        /** RunResponse */
        RunResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Hash */
            hash: string;
            snapshot: components["schemas"]["ImpactSnapshot"];
            decision: components["schemas"]["DecisionResponse"] | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /**
         * RunTaskRequest
         * @description Body of POST /projects/{project_id}/ai/run.
         */
        RunTaskRequest: {
            /** Task */
            task: string;
            /** Context */
            context?: {
                [key: string]: unknown;
            };
        };
        /**
         * RunTaskResponse
         * @description The execution, its validated output and the suggestions it produced.
         */
        RunTaskResponse: {
            execution: components["schemas"]["ExecutionResponse"];
            /** Output */
            output: {
                [key: string]: unknown;
            };
            /** Suggestions */
            suggestions: components["schemas"]["SuggestionResponse"][];
        };
        /** SaveAccountMap */
        SaveAccountMap: {
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /** Expected Version */
            expected_version: number;
            map: components["schemas"]["MapSnapshot"];
        };
        /** SaveArchitectureRevision */
        SaveArchitectureRevision: {
            /**
             * Baseline Id
             * Format: uuid
             */
            baseline_id: string;
            /** Expected Revision */
            expected_revision: number;
            model: components["schemas"]["ArchitectureModel"];
        };
        /** SaveBaselineEstimate */
        SaveBaselineEstimate: {
            /** Expected Revision */
            expected_revision: number;
            inputs: components["schemas"]["BaselineEstimateInputs-Input"];
        };
        /** SavePrototype */
        SavePrototype: {
            /** Expected Revision */
            expected_revision: number;
            model: components["schemas"]["PrototypeModel"];
        };
        /** SavedBaselineEstimate */
        SavedBaselineEstimate: {
            /** Revision */
            revision: number;
            inputs: components["schemas"]["BaselineEstimateInputs-Output"];
            /**
             * Updated At
             * Format: date-time
             */
            updated_at: string;
            totals: components["schemas"]["ImpactEstimate"];
        };
        /** ScopeClarification */
        ScopeClarification: {
            /** Suggestion Id */
            suggestion_id?: string | null;
            /** Clarification Id */
            clarification_id?: string | null;
            /** Requirement Id */
            requirement_id?: string | null;
            /** Question */
            question: string;
            /** Answer */
            answer: string;
        };
        /** ScopeRequirement */
        ScopeRequirement: {
            /**
             * Requirement Id
             * Format: uuid
             */
            requirement_id: string;
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Key */
            key: string;
            /** Version Number */
            version_number: number;
            /** Text */
            text: string;
            /** Type */
            type: string;
            /** Priority */
            priority: string;
            /** Provenance */
            provenance: string;
            /** Acceptance Criterion */
            acceptance_criterion: string;
            /** Rationale */
            rationale: string | null;
            /**
             * Reviewed By Id
             * Format: uuid
             */
            reviewed_by_id: string;
            /**
             * Reviewed Version Id
             * Format: uuid
             */
            reviewed_version_id: string;
            /** Review Note */
            review_note: string | null;
        };
        /** SealBaselineRequest */
        SealBaselineRequest: {
            /** Expected Hash */
            expected_hash: string;
            /** Expected Baseline Version */
            expected_baseline_version?: number | null;
            /** Note */
            note?: string | null;
        };
        /** SecurityInfo */
        SecurityInfo: {
            /**
             * Account Id
             * Format: uuid
             */
            account_id: string;
            /** Email Verified */
            email_verified: boolean;
            /** Mfa Enabled */
            mfa_enabled: boolean;
            /** Recovery Codes Left */
            recovery_codes_left: number;
            /** Activity */
            activity: components["schemas"]["ActivityInfo"][];
            /** Sessions */
            sessions: components["schemas"]["SessionInfo"][];
        };
        /** SessionInfo */
        SessionInfo: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Device */
            device: string;
            /** Current */
            current: boolean;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
        };
        /** SharedPrototype */
        SharedPrototype: {
            /**
             * Start Screen Id
             * Format: uuid
             */
            start_screen_id: string;
            /** Screens */
            screens: components["schemas"]["SharedPrototypeScreen"][];
        };
        /** SharedPrototypeScreen */
        SharedPrototypeScreen: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Body */
            body: string | null;
            /** Inputs */
            inputs: components["schemas"]["PrototypeInput"][];
            /** Actions */
            actions: components["schemas"]["PrototypeAction"][];
        };
        /** SignOffRelease */
        SignOffRelease: {
            /**
             * Expected Plan Id
             * Format: uuid
             */
            expected_plan_id: string;
            /** Summary */
            summary: string;
        };
        /** SubmitTask */
        SubmitTask: {
            /** Expected Revision */
            expected_revision: number;
            /** Evidence */
            evidence: string;
        };
        /**
         * SuggestionResponse
         * @description A pending proposal waiting for a human decision.
         */
        SuggestionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Execution Id
             * Format: uuid
             */
            execution_id: string;
            /**
             * Project Id
             * Format: uuid
             */
            project_id: string;
            /** Target Table */
            target_table: string;
            /** Target Id */
            target_id: string | null;
            /** Payload */
            payload: {
                [key: string]: unknown;
            };
            /** Status */
            status: string;
            /** Reviewed By Id */
            reviewed_by_id?: string | null;
            /** Reviewed At */
            reviewed_at?: string | null;
            /** Clarification Answer */
            clarification_answer?: string | null;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
        };
        /** TaskCoverage */
        TaskCoverage: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "screen" | "component" | "requirement";
            /** Requirement Version Ids */
            requirement_version_ids: string[];
            /** Screen Ids */
            screen_ids: string[];
            /** Component Ids */
            component_ids: string[];
        };
        /** TaskResponse */
        TaskResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /**
             * Status
             * @enum {string}
             */
            status: "todo" | "in_progress" | "submitted" | "changes_requested" | "approved";
            /** Revision */
            revision: number;
            /** Assignee Id */
            assignee_id: string | null;
            coverage: components["schemas"]["TaskCoverage"];
            latest_review?: components["schemas"]["TaskReviewResponse"] | null;
        };
        /** TaskReviewResponse */
        TaskReviewResponse: {
            /** Submitted By Id */
            submitted_by_id: string | null;
            /** Submitted Revision */
            submitted_revision: number;
            /**
             * Created At
             * Format: date-time
             */
            created_at: string;
            /** Evidence */
            evidence: string | null;
            /** Decision */
            decision: ("approved" | "changes_requested") | null;
            /** Reviewer Id */
            reviewer_id: string | null;
            /** Reviewed At */
            reviewed_at: string | null;
            /** Review Note */
            review_note: string | null;
            /** Checked Version Ids */
            checked_version_ids: string[];
            /** Verified Result */
            verified_result: boolean;
        };
        /** TeamRole */
        TeamRole: {
            /**
             * Role
             * @enum {string}
             */
            role: "viewer" | "editor" | "developer" | "approver";
        };
        /** Teammate */
        Teammate: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Email */
            email: string;
            /** Verified */
            verified: boolean;
        };
        /** TestOutcome */
        TestOutcome: {
            /**
             * Outcome
             * @enum {string}
             */
            outcome: "passed" | "failed";
        };
        /**
         * TokenResponse
         * @description The access token handed back by register and login.
         */
        TokenResponse: {
            /** Access Token */
            access_token: string;
            /**
             * Token Type
             * @default bearer
             */
            token_type: string;
        };
        /** TraceArtifactRef */
        TraceArtifactRef: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
        };
        /** TrialAssumption */
        TrialAssumption: {
            /** Statement */
            statement: string;
            /** Source */
            source: string;
            /** Decision */
            decision?: ("confirmed" | "deferred") | null;
        };
        /** TrialConstraint */
        TrialConstraint: {
            /** Source */
            source: string;
            /** Acceptance Check */
            acceptance_check?: string | null;
        };
        /** TrialDesignRequest */
        TrialDesignRequest: {
            /** Title */
            title: string;
            /** Brief */
            brief: string;
        };
        /** TrialDesignReview */
        TrialDesignReview: {
            /** Assumptions */
            assumptions?: components["schemas"]["TrialAssumption"][];
            /** Open Questions */
            open_questions?: components["schemas"]["TrialOpenQuestion"][];
            /** Constraints */
            constraints?: components["schemas"]["TrialConstraint"][];
            /**
             * Unverified Suggestions
             * @default 0
             */
            unverified_suggestions: number;
            /**
             * Coverage Truncated
             * @default false
             */
            coverage_truncated: boolean;
        };
        /** TrialOpenQuestion */
        TrialOpenQuestion: {
            /** Question */
            question: string;
            /** Source */
            source: string;
            /** Answer */
            answer?: string | null;
            /**
             * Deferred
             * @default false
             */
            deferred: boolean;
        };
        /** TrialWorkflowStep */
        TrialWorkflowStep: {
            /** Actor */
            actor: string;
            /** Action */
            action: string;
            /** Source */
            source: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "approval" | "booking" | "payment" | "lookup" | "notification" | "request" | "task";
            /** Component */
            component: string;
            /** Record */
            record: string;
            /** Rule */
            rule: string;
            /** Acceptance Check */
            acceptance_check?: string | null;
        };
        /** UpdateChange */
        UpdateChange: {
            /** Expected Revision */
            expected_revision: number;
            /**
             * Architecture Revision Id
             * Format: uuid
             */
            architecture_revision_id: string;
            /** Redraft Baseline Id */
            redraft_baseline_id?: string | null;
            proposal: components["schemas"]["ChangeProposal-Input"];
        };
        /** UpdateTask */
        UpdateTask: {
            /** Expected Revision */
            expected_revision: number;
            /** Title */
            title?: string | null;
            /** Status */
            status?: ("todo" | "in_progress") | null;
            /** Assignee Id */
            assignee_id?: string | null;
        };
        /**
         * UserResponse
         * @description A user as seen by the API: never the password hash.
         */
        UserResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Email Verified */
            email_verified: boolean;
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Full Name */
            full_name?: string | null;
        };
        /** ValidationError */
        ValidationError: {
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
            /** Input */
            input?: unknown;
            /** Context */
            ctx?: Record<string, never>;
        };
        /** VerifyEmail */
        VerifyEmail: {
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Password */
            password: string;
            /** Code */
            code: string;
        };
        /** WorkingVersion */
        WorkingVersion: {
            /**
             * Requirement Id
             * Format: uuid
             */
            requirement_id: string;
            /**
             * Baseline Version Id
             * Format: uuid
             */
            baseline_version_id: string;
            /**
             * Version Id
             * Format: uuid
             */
            version_id: string;
            /** Key */
            key: string;
            /** Number */
            number: number;
            /** Text */
            text: string;
            /** Acceptance Criterion */
            acceptance_criterion: string | null;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    read_health_api_v1_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
    read_readiness_api_v1_ready_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
            /** @description Storage unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
    report_error_api_v1_error_reports_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BrowserReport"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReportReceipt"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    register_api_v1_auth_register_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resend_api_v1_auth_verification_request_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    verify_email_api_v1_auth_verify_email_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VerifyEmail"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    forgot_password_api_v1_auth_password_request_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reset_password_api_v1_auth_password_reset_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResetPassword"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    change_password_api_v1_auth_password_change_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePassword"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    login_api_v1_auth_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_session_api_v1_auth_session_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
        };
    };
    open_session_api_v1_auth_session_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    close_session_api_v1_auth_session_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    security_info_api_v1_auth_security_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SecurityInfo"];
                };
            };
        };
    };
    revoke_session_api_v1_auth_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sign_out_everywhere_api_v1_auth_sessions_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    setup_mfa_api_v1_auth_mfa_setup_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmPassword"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    enable_mfa_api_v1_auth_mfa_enable_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EnableMFA"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string[];
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    renew_recovery_codes_api_v1_auth_mfa_recovery_codes_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmPassword"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string[];
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    disable_mfa_api_v1_auth_mfa_disable_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmPassword"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_account_api_v1_auth_account_export_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountExport"];
                };
            };
        };
    };
    export_records_api_v1_auth_account_export_records_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExportCursor"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportPage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    deletion_review_api_v1_auth_account_deletion_review_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeletionReview"];
                };
            };
        };
    };
    clear_activity_api_v1_auth_activity_clear_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PrivacyConfirmation"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_account_api_v1_auth_account_delete_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeleteAccount"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_map_api_v1_account_map_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountMapResponse"];
                };
            };
        };
    };
    save_map_api_v1_account_map_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveAccountMap"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountMapResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_event_api_v1_analytics_events_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Event"] | components["schemas"]["PilotEvent"] | components["schemas"]["IdeaEvent"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    generate_design_api_v1_trial_design_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TrialDesignRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectTrialDesign"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_projects_api_v1_projects_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectResponse"][];
                };
            };
        };
    };
    create_project_api_v1_projects_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProjectCreateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    page_projects_api_v1_projects_page_get: {
        parameters: {
            query?: {
                limit?: number;
                after?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectPage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_project_api_v1_projects__project_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    patch_project_api_v1_projects__project_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProjectPatchRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_team_api_v1_projects__project_id__team_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanMember"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_member_api_v1_projects__project_id__team__user_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    change_role_api_v1_projects__project_id__team__user_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TeamRole"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pending_invitations_api_v1_projects__project_id__invitations_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PendingInvitation"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    invite_api_v1_projects__project_id__invitations_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InviteRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cancel_invitation_api_v1_projects__project_id__invitations_cancel_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CancelInvitation"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    accept_api_v1_invitations_accept_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AcceptInvitation"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_requirements_api_v1_projects__project_id__requirements_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_requirement_api_v1_projects__project_id__requirements_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequirementCreateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    draft_from_trial_api_v1_projects__project_id__requirements_from_trial_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: number;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    page_requirements_api_v1_projects__project_id__requirements_page_get: {
        parameters: {
            query?: {
                limit?: number;
                after?: string | null;
                current_status?: ("draft" | "in_review" | "approved" | "rejected" | "superseded") | null;
                priority?: ("low" | "medium" | "high" | "critical") | null;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementPage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_requirement_api_v1_projects__project_id__requirements__requirement_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    patch_requirement_api_v1_projects__project_id__requirements__requirement_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequirementPatchRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_versions_api_v1_projects__project_id__requirements__requirement_id__versions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementVersionResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    confirm_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__confirm_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
                version_number: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementVersionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    submit_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__submit_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
                version_number: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    review_version_api_v1_projects__project_id__requirements__requirement_id__versions__version_number__review_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                requirement_id: string;
                version_number: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequirementReviewRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RequirementVersionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_clarifications_api_v1_projects__project_id__clarifications_get: {
        parameters: {
            query?: {
                status?: ("open" | "resolved" | "dismissed") | null;
                requirement_id?: string | null;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClarificationResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_clarification_api_v1_projects__project_id__clarifications_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClarificationCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClarificationResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    link_clarification_api_v1_projects__project_id__clarifications__q_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                q_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClarificationLink"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClarificationResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resolve_clarification_api_v1_projects__project_id__clarifications__q_id__resolve_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                q_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClarificationResolve"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClarificationResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_baselines_api_v1_projects__project_id__baselines_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    seal_baseline_api_v1_projects__project_id__baselines_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SealBaselineRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_baseline_api_v1_projects__project_id__baselines_candidate_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineCandidate"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    return_candidate_api_v1_projects__project_id__baselines_candidate_return_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReturnBaselineRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_baseline_api_v1_projects__project_id__baselines__baseline_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                baseline_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    verify_baseline_api_v1_projects__project_id__baselines__baseline_id__verify_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                baseline_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVerification"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    diff_baselines_api_v1_projects__project_id__baselines__baseline_id__diff_get: {
        parameters: {
            query: {
                against: string;
            };
            header?: never;
            path: {
                project_id: string;
                baseline_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineComparison"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_revisions_api_v1_projects__project_id__architecture_revisions_get: {
        parameters: {
            query: {
                baseline_id: string;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RevisionSummary"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_revision_api_v1_projects__project_id__architecture_revisions_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveArchitectureRevision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RevisionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_trial_architecture_draft_api_v1_projects__project_id__architecture_revisions_trial_draft_get: {
        parameters: {
            query: {
                baseline_id: string;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArchitectureModel"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_revision_api_v1_projects__project_id__architecture_revisions__revision_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RevisionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_coverage_api_v1_projects__project_id__architecture_revisions__revision_id__coverage_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CoverageResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_results_api_v1_projects__project_id__architecture_revisions__revision_id__test_results_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_result_api_v1_projects__project_id__architecture_revisions__revision_id__test_results__test_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                test_id: string;
                project_id: string;
                revision_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TestOutcome"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_mermaid_api_v1_projects__project_id__architecture_revisions__revision_id__mermaid_get: {
        parameters: {
            query?: {
                view?: "business" | "technical";
            };
            header?: never;
            path: {
                project_id: string;
                revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: string;
                    };
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_share_api_v1_projects__project_id__prototypes__architecture_revision_id__share_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeShareSummary"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    share_saved_prototype_api_v1_projects__project_id__prototypes__architecture_revision_id__share_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePrototypeShare"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeShareSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_share_api_v1_projects__project_id__prototypes__architecture_revision_id__share__share_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
                share_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_issue_api_v1_projects__project_id__prototypes_issues__issue_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                issue_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeIssueDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_issues_api_v1_projects__project_id__prototypes__architecture_revision_id__issues_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeIssueState"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    report_issue_api_v1_projects__project_id__prototypes__architecture_revision_id__issues_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReportPrototypeIssue"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeIssueSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    record_retest_api_v1_projects__project_id__prototypes_issues__issue_id__retests_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                issue_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RecordPrototypeRetest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeIssueDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_api_v1_projects__project_id__prototypes__architecture_revision_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_api_v1_projects__project_id__prototypes__architecture_revision_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                architecture_revision_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SavePrototype"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrototypeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    open_preview_api_v1_prototype_preview_open_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OpenPrototypeShare"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SharedPrototype"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    submit_feedback_api_v1_prototype_preview_feedback_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GuestPrototypeFeedback"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_baseline_estimate_api_v1_projects__project_id__estimates__baseline_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                baseline_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselinePlanningResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    write_baseline_estimate_api_v1_projects__project_id__estimates__baseline_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                baseline_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveBaselineEstimate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselinePlanningResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    summary_api_v1_projects__project_id__audit_summary_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditSummary"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    run_rules_api_v1_projects__project_id__audit_rules_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RuleRunResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    run_ai_api_v1_projects__project_id__audit_ai_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RunAuditRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditRunResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_findings_api_v1_projects__project_id__findings_get: {
        parameters: {
            query?: {
                severity?: ("low" | "medium" | "high" | "critical") | null;
                origin?: ("rule" | "ai") | null;
                status?: ("open" | "accepted" | "dismissed" | "applied") | null;
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decide_finding_api_v1_projects__project_id__findings__finding_id__decision_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                finding_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FindingDecision"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingDecisionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_changes_api_v1_projects__project_id__changes_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeSummary"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_change_api_v1_projects__project_id__changes_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NewChange"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    page_changes_api_v1_projects__project_id__changes_page_get: {
        parameters: {
            query?: {
                limit?: number;
                after?: string | null;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangePage"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_change_api_v1_projects__project_id__changes__change_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_change_api_v1_projects__project_id__changes__change_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateChange"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_comments_api_v1_projects__project_id__changes__change_id__comments_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    post_comment_api_v1_projects__project_id__changes__change_id__comments_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CommentRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_impact_runs_api_v1_projects__project_id__changes__change_id__impact_runs_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    analyze_change_api_v1_projects__project_id__changes__change_id__analyze_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnalyzeChange"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    review_change_api_v1_projects__project_id__changes__change_id__review_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewChange"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    apply_change_api_v1_projects__project_id__changes__change_id__apply_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                change_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApplyChange"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    run_ai_task_api_v1_projects__project_id__ai_run_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RunTaskRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunTaskResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    latest_project_ideas_api_v1_projects__project_id__ai_ideas_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectIdeaRun"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_executions_api_v1_projects__project_id__ai_executions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExecutionResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    run_intake_api_v1_projects__project_id__intake_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IntakeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntakeResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_suggestions_api_v1_projects__project_id__suggestions_get: {
        parameters: {
            query?: {
                status?: string | null;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestionResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    accept_suggestion_api_v1_projects__project_id__suggestions__suggestion_id__accept_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                suggestion_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["AcceptSuggestionRequest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcceptSuggestionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resolve_question_api_v1_projects__project_id__suggestions__suggestion_id__resolve_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                suggestion_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolveQuestionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reject_suggestion_api_v1_projects__project_id__suggestions__suggestion_id__reject_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                suggestion_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_api_v1_projects__project_id__work_plan_get: {
        parameters: {
            query?: {
                plan_id?: string | null;
            };
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanWorkspace"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    generate_api_v1_projects__project_id__work_plan_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PlanSource"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanWorkspace"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_member_api_v1_projects__project_id__work_plan_members_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddPlanMember"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanMember"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_task_api_v1_projects__project_id__work_plan_tasks__task_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                task_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTask"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaskResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    submit_task_api_v1_projects__project_id__work_plan_tasks__task_id__submit_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                task_id: string;
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitTask"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaskResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    review_task_api_v1_projects__project_id__work_plan_tasks__task_id__review_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                task_id: string;
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewTask"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaskResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_releases_api_v1_projects__project_id__releases_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseSummary"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    sign_off_api_v1_projects__project_id__releases_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignOffRelease"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_release_api_v1_projects__project_id__releases__release_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project_id: string;
                release_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReleaseDetail"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
