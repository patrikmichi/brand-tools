# Releasing

The package is public. `npm run check` confirms that it holds no font, picture, test or fixture; that it holds no data of a brand is checked by a person.

## The first release, by hand

A trusted publisher can be added only to a package that exists.

1. Check out `main` into a new folder, so that nothing of your own is packed: `git clone https://github.com/patrikmichi/brand-tools`.
2. `npm ci && npm run check`, then read `npm pack --dry-run`.
3. `npm login`, then `npm publish`. npm asks for the second factor.
4. Tag the same commit: `git tag v1.0.0 && git push origin v1.0.0`. The workflow run for this tag fails at its last step, because the version is there already.

## Then set up the trusted publisher

On npmjs.com open the package, Settings, Trusted publishing, and add GitHub Actions:

| Field | Value |
|---|---|
| Organization or user | `patrikmichi` |
| Repository | `brand-tools` |
| Workflow filename | `release.yml` |
| Environment | empty |
| Allowed actions | `npm stage publish` only |

A new configuration expires unless a release succeeds through it within 2 days: add it when the next version is ready, or delete an expired one and add it again then. After that release, set Publishing access to "Require two-factor authentication and disallow tokens".

## The following releases

1. Raise the version in a pull request (`npm version <patch|minor|major> --no-git-tag-version`) and merge it.
2. Tag the merged commit on `main`: `git tag v<version> && git push origin v<version>`.
3. When the workflow is green, open Staged Packages on npmjs.com, look at the files and approve with the second factor.

Brand repositories then get a pull request with the new version within a week.

References: [trusted publishing](https://docs.npmjs.com/trusted-publishers), [staged publishing](https://docs.npmjs.com/staged-publishing).
