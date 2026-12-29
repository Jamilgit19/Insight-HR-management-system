export async function extract(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error("Choose a file under 5 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "txt") return file.text();
  if (ext === "docx") {
    const JSZip = (await import("jszip")).default;
    const zip = await JSZip.loadAsync(file);
    const doc = zip.file("word/document.xml");
    if (!doc) throw Error("This DOCX has no readable document.");
    const xml = new DOMParser().parseFromString(
      await doc.async("string"),
      "application/xml",
    );
    return Array.from(xml.getElementsByTagNameNS("*", "p"))
      .map((p) => p.textContent)
      .join("\n");
  }
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      useWorkerFetch: false,
    });
    try {
      const doc = await task.promise;
      if (doc.numPages > 40) throw Error("Use a shorter CV or paste the text.");
      const pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        pages.push(
          (await page.getTextContent()).items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join(""),
        );
      }
      return pages.join("\n");
    } finally {
      await task.destroy();
    }
  }
  throw Error("Choose a PDF, DOCX or TXT file.");
}
export const encode = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(new Error("Could not read this file."));
    r.readAsDataURL(file);
  });
