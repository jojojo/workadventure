"""Offline deployment safety checks. No Docker, registry or production calls."""

import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch
import urllib.error

spec = importlib.util.spec_from_file_location("deploy", Path(__file__).with_name("deploy-production.py"))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


def container(service="play"):
    return {
        "Id": service + "-container", "Image": "sha256:old", "RestartCount": 0,
        "Config": {"Image": f"registry.example/{service}:old", "Env": ["MATRIX_AUTO_SYNC=false", "SECRET=private"]},
        "State": {"Status": "running", "Health": {"Status": "healthy"}},
        "HostConfig": {"Binds": ["data:/data"], "RestartPolicy": {"Name": "always"}},
        "Mounts": [{"Type": "volume", "Source": "/data", "Destination": "/data", "RW": True}],
    }


class DeploymentSafetyTests(unittest.TestCase):
    def test_oidc_group_policy_replaces_only_play_settings_and_removes_bypasses(self):
        for indent in ("    ", "      "):
            before = {"play": container(), "back": container("back")}
            before["play"]["Config"]["Env"] += ["OPENID_SCOPE=openid profile email", "MAP_EDITOR_ALLOW_ALL_USERS=true",
                "MAP_EDITOR_ALLOWED_USERS=previous@example.org"]
            original = ("services:\n  play:\n    image: play:old\n    environment:\n" +
                "".join(indent + "- " + x + "\n" for x in before["play"]["Config"]["Env"]) +
                "    volumes: [data:/data]\n  back:\n    image: back:old\n    environment:\n      - SECRET=other\n")
            changed, expected = deploy.configure_oidc_editor_group(original, before, "r-cto")
            env = deploy.environment_values(expected["play"]["Config"]["Env"])
            self.assertEqual(env["OPENID_SCOPE"], "openid profile email groups")
            self.assertEqual(env["OPENID_TAGS_CLAIM"], "groups")
            self.assertEqual(json.loads(env["OPENID_TAGS_MAPPING"]), {"r-cto": ["editor"]})
            self.assertEqual(env["MAP_EDITOR_ALLOW_ALL_USERS"], "false")
            self.assertEqual(env["MAP_EDITOR_ALLOWED_USERS"], "")
            self.assertEqual(env["SECRET"], "private")
            self.assertEqual(expected["back"], before["back"])
            self.assertIn("    volumes: [data:/data]\n  back:\n    image: back:old\n    environment:\n      - SECRET=other\n", changed)
            self.assertEqual(deploy.configure_oidc_editor_group(changed, expected, "r-cto"), (changed, expected))
            self.assertEqual(deploy.environment_values(before["play"]["Config"]["Env"])["MAP_EDITOR_ALLOW_ALL_USERS"], "true")

    def test_oidc_group_policy_rejects_ambiguous_yaml_and_invalid_groups(self):
        before = {"play": container()}
        with self.assertRaises(deploy.DeploymentError):
            deploy.configure_oidc_editor_group("services:\n  play:\n    environment:\n      SECRET: private\n", before, "r-cto")
        for group in ("", "r-cto\nOTHER=value", "${GROUP}", "a:b"):
            with self.assertRaises(deploy.DeploymentError):
                deploy.configure_oidc_editor_group("", before, group)

    def test_guest_invitation_flag_preserves_existing_oidc_permissions(self):
        before = {"play": container(), "back": container("back")}
        before["play"]["Config"]["Env"] += ['OPENID_TAGS_MAPPING={"r-cto":["editor"]}', 'MAP_EDITOR_ALLOW_ALL_USERS=false']
        original = ("services:\n  play:\n    image: play:old\n    environment:\n" +
                    "".join("      - " + line + "\n" for line in before["play"]["Config"]["Env"]) +
                    "  back:\n    image: back:old\n")
        changed, expected = deploy.configure_play_environment(original, before, {"GUEST_INVITES_ENABLED": "true"})
        env = deploy.environment_values(expected["play"]["Config"]["Env"])
        self.assertEqual(env["GUEST_INVITES_ENABLED"], "true")
        self.assertEqual(env["OPENID_TAGS_MAPPING"], '{"r-cto":["editor"]}')
        self.assertEqual(env["MAP_EDITOR_ALLOW_ALL_USERS"], "false")
        self.assertEqual(expected["back"], before["back"])
        self.assertEqual(deploy.configure_play_environment(changed, expected, {"GUEST_INVITES_ENABLED": "true"}), (changed, expected))

    def test_mas_authentication_preserves_homeserver_and_other_settings(self):
        before = {"play": container(), "back": container("back")}
        before["play"]["Config"]["Env"] += ["MATRIX_API_URI=https://matrix.example.org", "MATRIX_PUBLIC_URI=https://matrix.example.org"]
        original = ("services:\n  play:\n    image: play:old\n    environment:\n" +
                    "".join("      - " + line + "\n" for line in before["play"]["Config"]["Env"]) +
                    "  back:\n    image: back:old\n")
        changed, expected = deploy.configure_matrix_authentication(original, before, "https://account.example.org")
        env = deploy.environment_values(expected["play"]["Config"]["Env"])
        self.assertEqual(env["MATRIX_AUTHENTICATION_URI"], "https://account.example.org")
        self.assertEqual(env["MATRIX_API_URI"], "https://matrix.example.org")
        self.assertEqual(env["MATRIX_PUBLIC_URI"], "https://matrix.example.org")
        self.assertEqual(env["MATRIX_AUTO_SYNC"], "false")
        self.assertEqual(env["SECRET"], "private")
        self.assertEqual(expected["back"], before["back"])
        self.assertEqual(deploy.configure_matrix_authentication(changed, expected, "https://account.example.org"), (changed, expected))
        for uri in ("http://account.example.org", "https://user:password@account.example.org", "https://account.example.org?x=1",
                    "https://account.example.org#fragment", "https://${HOST}", "https://account.example.org\n"):
            with self.assertRaises(deploy.DeploymentError):
                deploy.configure_matrix_authentication(original, before, uri)

    def test_release_service_lists_preserve_rollback_compatibility(self):
        self.assertIn("uploader", deploy.services_for_release("v1.34.5"))
        self.assertNotIn("uploader", deploy.services_for_release("v1.35.0"))

    def test_uploader_migration_preserves_secrets_other_services_and_volumes(self):
        for setting in ("    - UPLOADER_URL=/uploader\n", "      UPLOADER_URL: /uploader\n"):
            before = {"play": container(), "uploader": container("uploader"), "redis": container("redis")}
            before["play"]["Config"]["Env"] += ["UPLOADER_URL=/uploader", "UPLOAD_MAX_FILESIZE=10"]
            original = ("services:\n  play:\n    image: play:old\n    environment:\n" + setting +
                        "    # keep\n  uploader:\n    image: uploader:old\n    labels:\n"
                        "      route: /uploader\n  redis:\n    image: redis:6\n"
                        "volumes:\n  upload-data: {}\n")
            changed, expected = deploy.migrate_without_uploader(original, before)
            self.assertNotIn("  uploader:", changed)
            self.assertNotIn("UPLOADER_URL", changed)
            self.assertIn("volumes:\n  upload-data: {}\n", changed)
            self.assertIn("    # keep\n  redis:\n    image: redis:6\n", changed)
            self.assertEqual(expected["play"]["Config"]["Env"], container()["Config"]["Env"])
            self.assertEqual(expected["redis"], before["redis"])
            self.assertIn("uploader", before)
            deploy.verify_settings(expected, copy.deepcopy(expected), {s: "sha256:old" for s in expected})
            with self.assertRaises(deploy.DeploymentError):
                deploy.verify_settings(expected, before, {s: "sha256:old" for s in before})
            self.assertEqual(deploy.migrate_without_uploader(changed, expected), (changed, expected))

    def test_uploader_migration_rejects_unhandled_references(self):
        for original in ("services:\n  play:\n    depends_on: [uploader]\n",
                         "services:\n  uploader:\n  uploader:\n"):
            with self.assertRaises(deploy.DeploymentError):
                deploy.migrate_without_uploader(original, {"uploader": container("uploader")})

    def test_retires_only_the_saved_uploader_without_removing_volumes(self):
        old = container("uploader")
        old["Config"]["Labels"] = {"com.docker.compose.project": "workadventure",
                                    "com.docker.compose.service": "uploader"}
        api = Mock()
        api.inspect.return_value = {"uploader": copy.deepcopy(old)}
        api.compose.return_value = "candidate"
        deploy.retire_uploader(api, {"uploader": old}, "candidate")
        self.assertEqual(api.docker.call_args_list[0].args, ("/containers/uploader-container/stop?t=15",))
        self.assertEqual(api.docker.call_args_list[1].args, ("/containers/uploader-container?v=false",))
        self.assertEqual(api.docker.call_args_list[1].kwargs, {"method": "DELETE"})
        for mutate in (lambda x: x.update(Id="replacement"),
                       lambda x: x["Config"]["Labels"].update({"com.docker.compose.project": "other"})):
            api.reset_mock()
            current = copy.deepcopy(old)
            mutate(current)
            api.inspect.return_value = {"uploader": current}
            with self.assertRaises(deploy.DeploymentError):
                deploy.retire_uploader(api, {"uploader": old}, "candidate")
            api.docker.assert_not_called()
        api.inspect.return_value = {}
        deploy.retire_uploader(api, {"uploader": old}, "candidate")
        api.docker.assert_not_called()

    def test_v135_failure_restores_saved_uploader_after_retirement(self):
        with tempfile.TemporaryDirectory() as directory:
            before = {s: container(s) for s in (*deploy.SERVICES, "uploader", "redis")}
            compose = "services:\n" + "".join(
                f"  {s}:\n    image: {x['Config']['Image']}\n" for s, x in before.items())
            api = Mock()
            api.discover.return_value = {"Id": 19, "EndpointId": 3, "Name": "workadventure", "Env": []}
            api.inspect.return_value = before
            api.compose.return_value = compose
            with patch.object(deploy, "git", side_effect=lambda *args: "123456789abcdef" if args[0] == "rev-parse" else ""), \
                    patch.object(deploy, "registry_auth", return_value="private-auth"), \
                    patch.object(deploy, "validate_compose"), patch.object(deploy, "checks"), \
                    patch.object(deploy, "image_manifest"), patch.object(deploy, "build_and_publish"), \
                    patch.object(deploy, "pull", return_value={s: "sha256:new" for s in deploy.SERVICES}), \
                    patch.object(deploy, "wait_healthy", side_effect=deploy.DeploymentError("Not healthy")) as health, \
                    patch.object(deploy, "retire_uploader") as retire, \
                    patch.object(deploy, "restore") as restore:
                with self.assertRaisesRegex(deploy.DeploymentError, "ancienne version restaurée"):
                    deploy.deploy(api, SimpleNamespace(release="v1.35.0"), Path(directory))
            retire.assert_called_once()
            self.assertNotIn("uploader", health.call_args.args[1])
            self.assertIn("redis", health.call_args.args[1])
            backup = restore.call_args.args[1]
            self.assertEqual((backup / "compose-before.yml").read_text(), compose)
            self.assertIn("uploader", json.loads((backup / "inspect-before.json").read_text()))

    def test_presence_setup_preserves_other_services_and_settings(self):
        before = {"play": container()}
        compose = "services:\n  play:\n    image: old\n    environment:\n      - MATRIX_AUTO_SYNC=false\n  back:\n    environment:\n      - KEEP=true\n"
        with tempfile.TemporaryDirectory() as directory:
            secret = Path(directory) / "presence-token"
            secret.write_text("synthetic-test-credential-with-32-characters")
            secret.chmod(0o600)
            changed, expected = deploy.enable_external_presence(compose, before, secret)
            self.assertEqual(changed.replace("      - EXTERNAL_PRESENCE_API_TOKEN=" + secret.read_text() + "\n", ""), compose)
            self.assertNotEqual(expected['play']['Config']['Env'], before['play']['Config']['Env'])
            deploy.verify_settings(expected, copy.deepcopy(expected), {'play': 'sha256:old'})
            with self.assertRaises(deploy.DeploymentError):
                deploy.enable_external_presence(changed, expected, secret)
            secret.chmod(0o644)
            with self.assertRaises(deploy.DeploymentError):
                deploy.enable_external_presence(compose, before, secret)

    def test_presence_setup_preserves_indentless_environment_lists(self):
        before = {"play": container()}
        compose = "services:\n  play:\n    volumes:\n      - preserved:/data\n    environment:\n    - MATRIX_AUTO_SYNC=false\n    - KEEP=true\n  back:\n    image: old\n"
        with tempfile.TemporaryDirectory() as directory:
            secret = Path(directory) / "presence-token"
            secret.write_text("synthetic-test-credential-with-32-characters")
            secret.chmod(0o600)
            changed, _ = deploy.enable_external_presence(compose, before, secret)
            insertion = "    - EXTERNAL_PRESENCE_API_TOKEN=" + secret.read_text() + "\n"
            self.assertIn("    environment:\n" + insertion + "    - MATRIX_AUTO_SYNC=false", changed)
            self.assertEqual(changed.replace(insertion, ""), compose)

    def test_compose_validation_fails_before_build_or_stack_update(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with patch.object(deploy.subprocess, "run", return_value=Mock(returncode=1)) as run:
                with self.assertRaises(deploy.DeploymentError):
                    deploy.validate_compose(root / "compose.yml", [{"name": "TEST", "value": "private"}], root)
                self.assertEqual(run.call_args.kwargs['env']['TEST'], 'private')
                self.assertNotIn('private', run.call_args.args[0])

    def test_custom_woka_setup_adds_only_the_authorized_volume(self):
        before = {"play": container()}
        before["play"]["Mounts"] = []
        before["play"]["HostConfig"]["Binds"] = None
        compose = ("services:\n  play:\n    image: registry.example/play:old\n"
                   "    environment:\n      SECRET: private\nvolumes:\n  existing: {}\nnetworks:\n  default: {}\n")
        changed, expected = deploy.enable_custom_woka_volume(compose, before, "/docker/volumes/wokas/_data")
        self.assertIn("      - eoloa-custom-wokas:/var/lib/workadventure/wokas:rw\n", changed)
        self.assertIn("    name: workadventure_custom-wokas\n", changed)
        self.assertIn("      SECRET: private\n", changed)
        self.assertIn("  existing: {}\nnetworks:\n  default: {}\n", changed)
        self.assertEqual(before['play']['Mounts'], [])
        self.assertEqual(expected['play']['Mounts'][0]['Source'], "/docker/volumes/wokas/_data")
        self.assertIsNone(expected['play']['HostConfig']['Binds'])
        self.assertEqual(expected['play']['HostConfig']['Mounts'], [{
            'Source': 'workadventure_custom-wokas', 'Target': '/var/lib/workadventure/wokas',
            'Type': 'volume', 'VolumeOptions': {}}])
        deploy.verify_settings(expected, copy.deepcopy(expected), {'play': 'sha256:old'})
        with self.assertRaises(deploy.DeploymentError):
            deploy.enable_custom_woka_volume(changed, expected, "/docker/volumes/wokas/_data")

    def test_custom_woka_setup_rejects_existing_mounts_or_ambiguous_compose(self):
        before = {"play": container()}
        with self.assertRaises(deploy.DeploymentError):
            deploy.enable_custom_woka_volume("services:\n  play:\nvolumes:\n", before, "/data")
        before['play']['Mounts'] = []
        for compose in ("services:\n  play:\n", "services:\n  play:\n  play:\nvolumes:\n"):
            with self.assertRaises(deploy.DeploymentError):
                deploy.enable_custom_woka_volume(compose, before, "/data")

    def test_replaces_only_image_lines_preserving_secret_and_comments(self):
        original = ('services:\n  play:\n    image: "registry.example/play:old" # keep\n'
                    '    environment:\n      VALUE: registry.example/play:old\n      PASSWORD: "a$#b"\n')
        result = deploy.replace_images(original, {"play": container()}, {"play": "registry.example/play:new"})
        self.assertEqual(result, original.replace('image: "registry.example/play:old"',
                                                 'image: "registry.example/play:new"'))

    def test_ambiguous_or_interpolated_images_are_not_deployed(self):
        for compose in ("image: ${PLAY_IMAGE}\n", "image: registry.example/play:old\n" * 2):
            with self.subTest(compose=compose), self.assertRaises(deploy.DeploymentError):
                deploy.replace_images(compose, {"play": container()}, {"play": "new"})

    def test_backup_permissions_and_secret_config_permissions(self):
        with tempfile.TemporaryDirectory() as directory:
            config = Path(directory) / "portainer.env"
            deploy.save(config, 'PORTAINER_URL="https://portainer.example"\nPORTAINER_API_KEY="private#token"\n')
            self.assertEqual(config.stat().st_mode & 0o777, 0o600)
            self.assertEqual(deploy.read_credentials(config), ("https://portainer.example", "private#token"))
            config.chmod(0o644)
            with self.assertRaises(deploy.DeploymentError):
                deploy.read_credentials(config)

    def test_cannot_place_backups_in_repository(self):
        with self.assertRaises(deploy.DeploymentError):
            deploy.private_dir(deploy.ROOT / "deployment-backups")

    def test_rejects_modified_environment_mounts_ports_images_or_service_list(self):
        before = {"play": container()}
        variants = []
        for mutate in (
            lambda x: x["play"]["Config"]["Env"].append("SECRET=changed"),
            lambda x: x["play"]["Mounts"][0].update(RW=False),
            lambda x: x["play"]["HostConfig"].update(PortBindings={"3000/tcp": []}),
            lambda x: x["play"].update(Image="sha256:unexpected"),
            lambda x: x.update(redis=container("redis")),
        ):
            after = copy.deepcopy(before)
            mutate(after)
            variants.append(after)
        for after in variants:
            with self.subTest(after=after), self.assertRaises(deploy.DeploymentError):
                deploy.verify_settings(before, after, {"play": "sha256:old"})

    def test_preserves_unset_empty_and_equals_in_environment_values(self):
        before = {"play": container()}
        before["play"]["Config"]["Env"] += ["OPTIONAL", "EMPTY=", "VALUE=a=b"]
        deploy.verify_settings(before, copy.deepcopy(before), {"play": "sha256:old"})

    def test_rejects_removing_or_assigning_unset_environment_variable(self):
        before = {"play": container()}
        before["play"]["Config"]["Env"].append("OPTIONAL")
        for replacement in (None, "OPTIONAL=", "OPTIONAL=enabled"):
            after = copy.deepcopy(before)
            after["play"]["Config"]["Env"].remove("OPTIONAL")
            if replacement is not None:
                after["play"]["Config"]["Env"].append(replacement)
            with self.subTest(replacement=replacement), self.assertRaises(deploy.DeploymentError):
                deploy.verify_settings(before, after, {"play": "sha256:old"})

    def test_api_errors_do_not_expose_secret_response_or_token(self):
        api = object.__new__(deploy.Portainer)
        api.url, api.key, api.opener = "https://portainer.example", "private-token", Mock()
        api.opener.open.side_effect = urllib.error.HTTPError(
            api.url, 401, "password=private-secret", {}, None)
        with self.assertRaises(deploy.DeploymentError) as raised:
            api.request("/stacks")
        self.assertNotIn("private", str(raised.exception))
        self.assertNotIn("password", str(raised.exception))

    def test_refuses_credential_redirects(self):
        handler = deploy.NoRedirect()
        self.assertIsNone(handler.redirect_request(None, None, 302, "", {}, "https://other.example"))

    def test_rollback_refuses_external_changes_before_update(self):
        with tempfile.TemporaryDirectory() as directory:
            backup = Path(directory)
            deploy.save(backup / "inspect-before.json", {"play": container()})
            deploy.save(backup / "stack-before.json", {"Id": 19, "EndpointId": 3, "Name": "workadventure", "Env": []})
            deploy.save(backup / "compose-before.yml", "old compose")
            deploy.save(backup / "compose-after.yml", "our compose")
            api = Mock()
            api.discover.return_value = {"Env": []}
            api.compose.return_value = "someone else's compose"
            with self.assertRaises(deploy.DeploymentError):
                deploy.restore(api, backup)
            api.update.assert_not_called()

    def test_stack_updates_disable_global_pull_and_prune(self):
        api = object.__new__(deploy.Portainer)
        api.endpoint, api.stack_id, api.request = 3, 19, Mock()
        api.update("preserved compose", [{"name": "SECRET", "value": "private"}])
        payload = api.request.call_args.kwargs["payload"]
        self.assertFalse(payload["PullImage"])
        self.assertFalse(payload["Prune"])
        self.assertEqual(payload["StackFileContent"], "preserved compose")

    def test_rollback_refuses_changed_old_tag(self):
        with tempfile.TemporaryDirectory() as directory:
            backup = Path(directory)
            deploy.save(backup / "inspect-before.json", {"play": container()})
            deploy.save(backup / "stack-before.json", {"Id": 19, "EndpointId": 3, "Name": "workadventure", "Env": []})
            deploy.save(backup / "compose-before.yml", "old compose")
            deploy.save(backup / "compose-after.yml", "new compose")
            api = Mock()
            api.discover.return_value = {"Env": []}
            api.compose.return_value = "new compose"
            api.docker.return_value = {"Id": "sha256:overwritten"}
            with self.assertRaises(deploy.DeploymentError):
                deploy.restore(api, backup)
            api.update.assert_not_called()

    def test_existing_published_images_are_never_rebuilt_or_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(deploy.subprocess, "run", return_value=SimpleNamespace(returncode=0)) as run, \
                    patch.object(deploy, "image_manifest") as verify:
                deploy.build_and_publish(Path(directory), {"play": "play:tag", "back": "back:tag"}, "commit")
            self.assertEqual(verify.call_count, 2)
            self.assertFalse(any(call.args[0][:3] == ["docker", "buildx", "build"] for call in run.call_args_list))

    def test_deployment_failure_after_stack_update_restores_saved_stack(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory)
            before = {s: container(s) for s in deploy.services_for_release("v1.34.5")}
            compose = "services:\n" + "".join(
                f"  {s}:\n    image: {x['Config']['Image']}\n" for s, x in before.items())
            api = Mock()
            api.discover.return_value = {"Id": 19, "EndpointId": 3, "Name": "workadventure", "Env": []}
            api.inspect.return_value = before
            api.compose.return_value = compose
            def git_stub(*args):
                return "" if args[0] != "rev-parse" else "123456789abcdef"
            with patch.object(deploy, "git", side_effect=git_stub), \
                    patch.object(deploy, "registry_auth", return_value="private-auth"), \
                    patch.object(deploy, "checks"), patch.object(deploy, "image_manifest"), \
                    patch.object(deploy, "build_and_publish"), \
                    patch.object(deploy, "pull", return_value={s: "sha256:new" for s in before}), \
                    patch.object(deploy, "wait_healthy", side_effect=deploy.DeploymentError("Not healthy")), \
                    patch.object(deploy, "restore") as restore:
                with self.assertRaisesRegex(deploy.DeploymentError, "ancienne version restaurée"):
                    deploy.deploy(api, SimpleNamespace(release="v1.34.5"), state)
            api.update.assert_called_once()
            restore.assert_called_once()
            backup = restore.call_args.args[1]
            self.assertEqual((backup / "compose-before.yml").read_text(), compose)

    def test_health_needs_three_successful_samples_and_keeps_existing_restart_count(self):
        with tempfile.TemporaryDirectory() as directory:
            before = {"play": container()}
            before["play"]["RestartCount"] = 2
            api = Mock()
            api.inspect.return_value = before
            with patch.object(deploy, "endpoints"), patch.object(deploy.time, "sleep"):
                deploy.wait_healthy(api, before, {"play": "sha256:old"}, Path(directory))
            self.assertEqual(api.inspect.call_count, 3)

    def test_registry_manifest_selects_linux_amd64_not_attestation(self):
        index = {"manifests": [
            {"digest": "sha256:arm", "platform": {"os": "linux", "architecture": "arm64"}},
            {"digest": "sha256:amd", "platform": {"os": "linux", "architecture": "amd64"}},
            {"digest": "sha256:attestation", "platform": {"os": "unknown", "architecture": "unknown"}},
        ]}
        with patch.object(deploy, "captured", side_effect=[json.dumps(index), '{"config":{"digest":"sha256:config"}}']) as run:
            self.assertEqual(deploy.image_manifest("registry.example/play:tag")["config"]["digest"], "sha256:config")
            self.assertEqual(run.call_args.args[0][-1], "registry.example/play:tag@sha256:amd")


if __name__ == "__main__":
    unittest.main()
