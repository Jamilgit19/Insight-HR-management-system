## From a CV folder to the first call

Open [Recruiting → Call list](http://127.0.0.1:3210/demo/recruiting?view=calls). In the demo, select **Import folder → Try sample folder** to try the flow with fictional CVs. For a new company, create a job under **Jobs & keywords** first.

### Import options

- **Choose synced folder** reads a Google Drive for desktop folder, a synced OneDrive directory or another folder accessible to the browser. The browser may include nested folders. Use a folder dedicated to the selected job. Use **Select files** when a folder picker is unavailable.
- **Scan Drive folder** uses read-only Google Drive access from the app server. It reads direct files in the linked folder. It does not follow subfolders or shortcuts. Linking is available only to owners and admins of the enabled workspace. Google Docs are exported as plain text. PDFs, DOCX and TXT files are read as files.
- Scan on demand when new applications arrive. The app does not continuously monitor Drive. Each scan supports 200 files, up to 5 MB, 40 PDF pages and 50,000 extracted characters per CV. Split larger sets by role or batch. Image-only scans need OCR before import.
- Inspect the parsed name, email, phone and CV text by expanding a row. The parser makes suggestions that can be corrected. CVs with missing information or readability warnings start unchecked. Review these rows and select them manually when appropriate. Only selected CVs are imported. No original file is changed in Drive. A file already imported for this job or an existing application email is skipped. Edit the existing application when a file is revised.
- The app imports one record at a time. If interrupted, successful records remain saved. A rescan skips those records.

### Connect a Google Drive folder

1. Use a dedicated Google Cloud service account with the Drive API enabled. Share only the intended recruiting folder with that account as a viewer. Use a separate identity per organization.
2. Store the account credential file privately outside the project and web root. Set GOOGLE_APPLICATION_CREDENTIALS to its absolute path in the server environment. Set INSIGHT_DRIVE_ORG to the authorized workspace ID displayed in **Import folder**. The server uses the Google authentication library and the Drive read-only scope. Credentials stay off the client. This is separate from ChatGPT's Google Drive connection.
3. Restart the app. In the authorized company workspace, select the role, enter the Google Drive folder link or ID, and choose **Scan Drive folder**. The connection stays attached to that job until disconnected. Disconnecting does not delete imported applications.
4. Confirm folder sharing, private storage, recruiter access and local applicant data retention rules before using real CVs. Google API calls were tested with simulated responses. Verify the live connection with a non-sensitive sample first.

Google reference material includes [folder listing](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list) and [file download and export](https://developers.google.com/workspace/drive/api/guides/manage-downloads).

### ATS checks and ranking

The five readability checks flag sparse extracted text, broken characters or word spacing, a missing email address, and unrecognized experience or skills/education headings. The section checks use English headings. These are text heuristics. They do not certify compatibility with a specific ATS, detect every layout issue or measure job ability. Compare flagged text with the original, especially tables, columns, scans and non-English CVs.

The call list is per role and includes Applied and Shortlisted applications. It sorts by the number of distinct required terms matched, then by distinct preferred terms. Repeated words count once. Equal matches share a rank, displayed in application order. A lower rank indicates fewer literal matches and may miss synonyms. Review evidence and equivalent experience yourself. Readability warnings do not lower a rank. No ranking action rejects a candidate, changes a stage or contacts anyone.

Use the filters to check all required terms, find missing terms and inspect flagged CVs. The first card shows the highest-ranked person in the filtered view. Open **Call details** to review contact information, optionally open the phone dialer and save the outcome. **Reached** removes a record from open calls. **Call back** and **No answer** stay open. Export CSV includes the filtered ranking, matched and missing required terms, preferred matches, readability warnings and contact status. Keep this export private.

Run `npm run test:screening` with the preview on port 3210 and Chrome installed for the folder, ranking, export, call status and mobile flow.
