# Upload plan

`brand upload <plan.json>` sends files to presigned addresses. Whoever hands out the addresses writes the plan; the command signs in nowhere and holds no key.

```json
{
  "version": 1,
  "files": [
    { "path": "out/post-1.png", "sha256": "<64 hex>", "size": 183204, "url": "https://...", "headers": { "content-type": "image/png" } },
    {
      "path": "/Volumes/footage/reel.mp4", "sha256": "<64 hex>", "size": 734003200,
      "upload_id": "<id of the multipart upload>", "part_size": 104857600,
      "parts": [{ "number": 1, "url": "https://..." }, { "number": 2, "url": "https://..." }],
      "complete": { "url": "https://..." }
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `path` | relative to the brand, or absolute. The file must lie in the brand or in a folder named under `folders` in its `local.yaml`; without a brand, beside the plan |
| `sha256`, `size` | of the whole file. Both are checked for every file before anything is sent |
| `url` | one `PUT` with the whole file |
| `headers` | sent as they are; only headers the address was signed with. A `content-length` must be the number of bytes of that request, and a completion may name none, else nothing is sent |
| `upload_id`, `part_size`, `parts` | a multipart upload: part `n` is the bytes from `(n - 1) * part_size`, one `PUT` each |
| `complete` | optional address of the S3 `CompleteMultipartUpload`, called with the ETags after the last part |

Addresses are `https`; `http` only to `localhost`. Redirects are refused. At most 20 files.

## Continuation

What arrived is written to `<plan.json>.state.json`. Running the command again sends only what is missing. When the addresses have expired, write new ones into a plan of the same name. A single file counts as sent while its `sha256` and the address without its query are the same. Parts stay valid while `sha256`, `upload_id` and `part_size` are the same; parts that the state has may be left out of the new plan, down to `"parts": []` when only the completion is missing.

Every block and part is held against its hash from the check before it leaves, so a file that changes meanwhile stops the upload and none of its new bytes are sent.

## Result

On success the command prints a JSON array: `path`, `sha256`, `size`, and for a multipart file `upload_id` and `parts` (`number`, `etag`), so that the upload can be completed by the one who started it. Progress goes to stderr.
