# Code signing policy

TouchRail is MIT-licensed. No SignPath Foundation certificate has been granted yet. Only files in the signed-windows artifact with verified Authenticode signatures are signed releases. Do not assume an unsigned build will pass Smart App Control.

- Author, reviewer of external contributions and designated release approver for the initial repository — [helios1501](https://github.com/helios1501). Confirm these responsibilities before requesting production signing. Require MFA for collaborators on GitHub and SignPath.
- Each release requires manual approval by a trusted team member. Check the diff, dependencies, tag, workflow and artifact origin before approving. Review external changes before merge. Do not sign third-party Node or Koffi binaries under this project.
- [Privacy policy](PRIVACY.md). Link this signing policy from all download pages. After acceptance add the attribution “Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org)” to the project and release pages.

## One-time setup

1. Verify the unsigned artifacts on Windows. Publish the reviewed unsigned beta with its functionality and limitations clearly described. The [Foundation terms](https://signpath.org/terms) require an existing release and active maintenance. [Apply here](https://signpath.org/apply). Approval is not automatic.
2. In SignPath, link the GitHub.com trusted build connector to this project and authorize its GitHub app for TouchRail. Use a manual approval policy and a submitter token limited to that project and policy. Configure a ZIP artifact using [ci/signpath.xml](ci/signpath.xml) and enforce the product metadata. The workflow supplies version from package.json. Confirm any additional restrictions with SignPath.
3. In [GitHub rules](https://github.com/helios1501/TouchRail/settings/rules) protect main and create an active tag ruleset for v* restricting creation, update and deletion to approved release maintainers. Require review for workflow and build changes. Never tag unreviewed code.
4. Create GitHub [environment](https://github.com/helios1501/TouchRail/settings/environments) named **signpath-production**. Restrict deployments to tags matching v* only. Configure the following environment values. Never commit tokens.

| Name | Kind |
| --- | --- |
| SIGNPATH_API_TOKEN | Secret |
| SIGNPATH_ORGANIZATION_ID | Variable |
| SIGNPATH_PROJECT_SLUG | Variable |
| SIGNPATH_SIGNING_POLICY_SLUG | Variable |
| SIGNPATH_ARTIFACT_CONFIGURATION_SLUG | Variable |

## Release procedure

PRs, pushes to main and manual runs build unsigned Windows artifacts without SignPath credentials. After setup, push a new protected tag matching the version on the reviewed main commit, e.g. v0.2.1 for 0.2.1. A tag push triggers the sign job. A manual workflow dispatch never submits to SignPath. Approve in SignPath within 60 minutes. Check the expected publisher in the Actions log. Download signed-windows with both EXEs and SHA256SUMS.txt from Actions. Publication is separate. The workflow does not sign extracted dependencies, the NSIS uninstaller or user plugins. Test installed and portable modes on Windows before public release.

[GitHub connector documentation](https://docs.signpath.io/trusted-build-systems/github)
