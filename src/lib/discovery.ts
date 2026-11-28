import { isValidHttpUrl } from "./sanitize";

export interface DiscoveredBook {
  externalId: string;
  sourceName: "Project Gutenberg" | "Internet Archive" | "Tagalog Wikisource" | "Open Library" | "Google Books";
  title: string;
  author: string;
  publicationYear: number | null;
  publicationInfo: string;
  genreSuggestion: string;
  description: string;
  coverUrl: string;
  sourceUrl: string;
  readingUrl: string;
  availabilityType: "full-text" | "preview" | "external-link";
  canHostFullText: boolean;
  copyrightStatus: string;
  licenseInfo: string;
  language: string;
}

const HEADERS = {
  "User-Agent": "SalinTalaDigitalLibrary/1.0 (https://salintala.local; educational-nonprofit)",
  Accept: "application/json,text/plain,*/*",
};

function inferGenreFromMetadata(title: string, desc: string, subjects: string[] = []): string {
  const hay = `${title} ${desc} ${subjects.join(" ")}`.toLowerCase();
  if (hay.includes("tula") || hay.includes("poem") || hay.includes("poetry") || hay.includes("awit") || hay.includes("korido") || hay.includes("florante")) {
    return "tula";
  }
  if (hay.includes("nobela") || hay.includes("novel") || hay.includes("noli me") || hay.includes("filibusterismo") || hay.includes("banaag") || hay.includes("nena at neneng")) {
    return "nobela";
  }
  if (hay.includes("pabula") || hay.includes("fable")) return "pabula";
  if (hay.includes("alamat") || hay.includes("legend")) return "alamat";
  if (hay.includes("mitolohiya") || hay.includes("myth") || hay.includes("epic") || hay.includes("folk-tales") || hay.includes("folk tales")) {
    return "mitolohiya";
  }
  if (hay.includes("dula") || hay.includes("play") || hay.includes("drama") || hay.includes("sarsuwela")) return "dula";
  if (hay.includes("pambata") || hay.includes("children") || hay.includes("kabataan")) return "kuwentong-pambata";
  if (hay.includes("sanaysay") || hay.includes("essay") || hay.includes("century hence") || hay.includes("indolence") || hay.includes("urbana")) {
    return "sanaysay";
  }
  if (hay.includes("grammar") || hay.includes("dictionary") || hay.includes("kartilya") || hay.includes("manual") || hay.includes("text")) {
    return "educational-and-learning-materials";
  }
  if (hay.includes("kuwento") || hay.includes("story") || hay.includes("stories") || hay.includes("tales")) {
    return "maikling-kuwento";
  }
  return "klasikong-panitikan";
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<table[\s\S]*?<\/table>/gi, "")
    .replace(/<div class="ws-noexport[\s\S]*?<\/div>/gi, "")
    .replace(/<span class="mw-editsection[\s\S]*?<\/span>/gi, "")
    .replace(/<sup[\s\S]*?<\/sup>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#160;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function searchInternetArchive(query: string): Promise<DiscoveredBook[]> {
  const safeQ = query.trim().replace(/"/g, "");
  const iaQuery = `(${safeQ}) AND mediatype:texts AND -title:tlwiki* AND -collection:opensource_wikipedia`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(iaQuery)}&fl[]=identifier,title,creator,year,language,licenseurl,rights,description,subject,collection&sort[]=downloads+desc&rows=10&page=1&output=json`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    response?: {
      docs?: Array<{
        identifier: string;
        title?: string;
        creator?: string | string[];
        year?: string | number;
        language?: string | string[];
        licenseurl?: string;
        rights?: string;
        description?: string | string[];
        subject?: string | string[];
        collection?: string | string[];
      }>;
    };
  };

  return (data.response?.docs || []).map((doc) => {
    const title = String(doc.title || doc.identifier);
    const author = Array.isArray(doc.creator) ? doc.creator.join(", ") : String(doc.creator || "Hindi Tukoy");
    const desc = Array.isArray(doc.description)
      ? doc.description.join(" ")
      : String(doc.description || "Digitized text preserved on the Internet Archive.");
    const subjects = Array.isArray(doc.subject) ? doc.subject : doc.subject ? [doc.subject] : [];
    const collections = Array.isArray(doc.collection) ? doc.collection : doc.collection ? [doc.collection] : [];
    const yearNum = doc.year ? Number.parseInt(String(doc.year), 10) : null;
    const isGutenberg = collections.includes("gutenberg") || doc.identifier.endsWith("gut");
    const isPublicDomain =
      Boolean(doc.licenseurl?.includes("publicdomain")) ||
      String(doc.rights || "").toLowerCase().includes("public domain") ||
      (yearNum !== null && !Number.isNaN(yearNum) && yearNum <= 1928) ||
      isGutenberg;

    const langRaw = Array.isArray(doc.language) ? doc.language.join(", ") : String(doc.language || "Tagalog / English");
    const cleanDesc = stripHtml(desc).slice(0, 320);

    return {
      externalId: doc.identifier,
      sourceName: isGutenberg ? "Project Gutenberg" : "Internet Archive",
      title,
      author,
      publicationYear: yearNum && !Number.isNaN(yearNum) ? yearNum : null,
      publicationInfo: `${isGutenberg ? "Project Gutenberg / Internet Archive" : "Internet Archive"}${yearNum ? ` (${yearNum})` : ""}`,
      genreSuggestion: inferGenreFromMetadata(title, cleanDesc, subjects),
      description: cleanDesc || "Archival Filipino or Tagalog literary work from Internet Archive.",
      coverUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
      sourceUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      readingUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      availabilityType: isPublicDomain ? "full-text" : "preview",
      canHostFullText: isPublicDomain,
      copyrightStatus: isPublicDomain ? "Public Domain" : "Verify Rights / Borrow or Preview Only",
      licenseInfo: doc.licenseurl || doc.rights || (isPublicDomain ? "Public Domain / Open Access Archive" : "Internet Archive Controlled Digital Lending / External"),
      language: langRaw,
    };
  });
}

async function searchWikisourceTagalog(query: string): Promise<DiscoveredBook[]> {
  const url = `https://tl.wikisource.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=0&srlimit=8&format=json`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
  };

  return (data.query?.search || [])
    .filter((item) => !item.title.includes("/") && !item.title.toLowerCase().includes("biblia"))
    .map((item) => {
      const cleanSnippet = stripHtml(item.snippet || "");
      const pageUrl = `https://tl.wikisource.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`;
      return {
        externalId: `tlws:${item.pageid}:${item.title}`,
        sourceName: "Tagalog Wikisource",
        title: item.title,
        author: "Wikisource Tagalog Contributors / Classic Philippine Author",
        publicationYear: null,
        publicationInfo: "Tagalog Wikisource Digital Archive",
        genreSuggestion: inferGenreFromMetadata(item.title, cleanSnippet),
        description: cleanSnippet || `Public-domain Tagalog literary text "${item.title}" archived on Tagalog Wikisource.`,
        coverUrl: "",
        sourceUrl: pageUrl,
        readingUrl: pageUrl,
        availabilityType: "full-text",
        canHostFullText: true,
        copyrightStatus: "Public Domain / CC BY-SA 4.0",
        licenseInfo: "Public Domain & Creative Commons Attribution-ShareAlike (Wikisource)",
        language: "Tagalog",
      };
    });
}

async function searchOpenLibrary(query: string): Promise<DiscoveredBook[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    docs?: Array<{
      key: string;
      title?: string;
      author_name?: string[];
      first_publish_year?: number;
      cover_i?: number;
      ia?: string[];
      language?: string[];
      subject?: string[];
      public_scan_b?: boolean;
    }>;
  };

  return (data.docs || []).map((doc) => {
    const title = doc.title || "Untitled Work";
    const author = doc.author_name?.join(", ") || "Unknown Author";
    const coverUrl = doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
      : doc.ia?.[0]
        ? `https://archive.org/services/img/${encodeURIComponent(doc.ia[0])}`
        : "";
    const workUrl = `https://openlibrary.org${doc.key}`;
    const hasPublicScan = Boolean(doc.public_scan_b && doc.ia?.[0]);
    const readingUrl = hasPublicScan
      ? `https://archive.org/details/${encodeURIComponent(doc.ia![0])}`
      : workUrl;

    return {
      externalId: doc.key,
      sourceName: "Open Library",
      title,
      author,
      publicationYear: doc.first_publish_year || null,
      publicationInfo: `Open Library${doc.first_publish_year ? ` (First published ${doc.first_publish_year})` : ""}`,
      genreSuggestion: inferGenreFromMetadata(title, "", doc.subject || []),
      description: `Cataloged in Open Library${doc.subject?.length ? ` — Subjects: ${doc.subject.slice(0, 4).join(", ")}` : "."}`,
      coverUrl,
      sourceUrl: workUrl,
      readingUrl,
      availabilityType: hasPublicScan ? "preview" : "external-link",
      canHostFullText: false,
      copyrightStatus: hasPublicScan ? "Open Library Public Scan (External Reader)" : "Copyright / External Catalog Link Only",
      licenseInfo: "External Reading Link via Open Library (do not republish copyrighted contents)",
      language: doc.language?.join(", ") || "Tagalog / Filipino",
    };
  });
}

async function searchGoogleBooks(query: string): Promise<DiscoveredBook[]> {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY ? `&key=${encodeURIComponent(process.env.GOOGLE_BOOKS_API_KEY)}` : "";
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=6${apiKey}`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      volumeInfo?: {
        title?: string;
        authors?: string[];
        publishedDate?: string;
        publisher?: string;
        description?: string;
        categories?: string[];
        language?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
        previewLink?: string;
        infoLink?: string;
      };
      accessInfo?: {
        viewability?: string;
        publicDomain?: boolean;
        webReaderLink?: string;
      };
    }>;
  };

  return (data.items || []).map((item) => {
    const v = item.volumeInfo || {};
    const a = item.accessInfo || {};
    const thumb = (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || "").replace(/^http:\/\//, "https://");
    const yearMatch = v.publishedDate?.match(/\d{4}/);
    const yearNum = yearMatch ? Number.parseInt(yearMatch[0], 10) : null;
    const viewability = a.viewability || "NO_PAGES";
    const availabilityType: "full-text" | "preview" | "external-link" =
      a.publicDomain && viewability === "ALL_PAGES"
        ? "full-text"
        : viewability === "PARTIAL" || viewability === "ALL_PAGES"
          ? "preview"
          : "external-link";

    return {
      externalId: `gb:${item.id}`,
      sourceName: "Google Books",
      title: v.title || "Untitled Volume",
      author: v.authors?.join(", ") || "Unknown Author",
      publicationYear: yearNum,
      publicationInfo: `${v.publisher || "Google Books"}${v.publishedDate ? ` (${v.publishedDate})` : ""}`,
      genreSuggestion: inferGenreFromMetadata(v.title || "", v.description || "", v.categories || []),
      description: (v.description || "Bibliographic record from Google Books.").slice(0, 320),
      coverUrl: thumb,
      sourceUrl: v.infoLink || v.previewLink || `https://books.google.com/books?id=${item.id}`,
      readingUrl: a.webReaderLink || v.previewLink || v.infoLink || `https://books.google.com/books?id=${item.id}`,
      availabilityType,
      canHostFullText: false,
      copyrightStatus: a.publicDomain ? "Public Domain (Google Books)" : `Google Books (${viewability}) — External Preview Only`,
      licenseInfo: "External Preview / Link Only — Respect publisher rights",
      language: v.language || "tl / en",
    };
  });
}

export async function discoverOnlineBooks(query: string, sourceFilter = "all"): Promise<{
  results: DiscoveredBook[];
  warnings: string[];
}> {
  const warnings: string[] = [];
  const tasks: Array<Promise<DiscoveredBook[]>> = [];

  const wantIA = sourceFilter === "all" || sourceFilter === "archive" || sourceFilter === "gutenberg";
  const wantWiki = sourceFilter === "all" || sourceFilter === "wikisource";
  const wantOL = sourceFilter === "all" || sourceFilter === "openlibrary";
  const wantGB = sourceFilter === "all" || sourceFilter === "google";

  if (wantIA) {
    tasks.push(
      searchInternetArchive(query).catch((err) => {
        warnings.push(`Limitado ang paghahanap sa Internet Archive / Gutenberg: ${err.message}`);
        return [];
      })
    );
  }
  if (wantWiki) {
    tasks.push(
      searchWikisourceTagalog(query).catch((err) => {
        warnings.push(`Limitado ang paghahanap sa Tagalog Wikisource: ${err.message}`);
        return [];
      })
    );
  }
  if (wantOL) {
    tasks.push(
      searchOpenLibrary(query).catch((err) => {
        warnings.push(`Limitado ang paghahanap sa Open Library: ${err.message}`);
        return [];
      })
    );
  }
  if (wantGB) {
    tasks.push(
      searchGoogleBooks(query).catch((err) => {
        warnings.push(`Hindi magamit ang Google Books sa ngayon: ${err.message}`);
        return [];
      })
    );
  }

  const batches = await Promise.all(tasks);
  let combined = batches.flat();
  if (sourceFilter === "gutenberg") {
    combined = combined.filter((item) => item.sourceName === "Project Gutenberg");
  }

  // Filter out Archive.org "notfound" placeholder images or broken cover thumbnails in parallel
  await Promise.all(
    combined.map(async (item) => {
      if (!item.coverUrl) return;
      try {
        const res = await fetch(item.coverUrl, {
          method: "HEAD",
          headers: HEADERS,
          redirect: "follow",
          signal: AbortSignal.timeout(3500),
        });
        if (!res.ok || res.url.includes("notfound")) {
          item.coverUrl = "";
        }
      } catch {
        // leave or clear if unreachable
      }
    })
  );

  return { results: combined, warnings };
}

export async function verifySourceUrls(params: {
  sourceUrl: string;
  readingUrl: string;
  coverUrl?: string;
}): Promise<{
  valid: boolean;
  sourceOk: boolean;
  readingOk: boolean;
  coverOk: boolean;
  message: string;
}> {
  if (!isValidHttpUrl(params.sourceUrl) || !isValidHttpUrl(params.readingUrl)) {
    return {
      valid: false,
      sourceOk: false,
      readingOk: false,
      coverOk: false,
      message: "Ang URL ng Pinagmulan at URL sa Pagbabasa ay dapat wastong http:// o https:// na link.",
    };
  }

  async function probe(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, {
        method: "HEAD",
        headers: HEADERS,
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return true;
      if (res.status === 405 || res.status === 403) {
        const getRes = await fetch(url, {
          method: "GET",
          headers: HEADERS,
          redirect: "follow",
          signal: AbortSignal.timeout(8000),
        });
        return getRes.ok;
      }
      return false;
    } catch {
      return false;
    }
  }

  const [sourceOk, readingOk, coverOk] = await Promise.all([
    probe(params.sourceUrl),
    params.readingUrl === params.sourceUrl ? Promise.resolve(true) : probe(params.readingUrl),
    params.coverUrl && isValidHttpUrl(params.coverUrl) ? probe(params.coverUrl) : Promise.resolve(true),
  ]);

  const valid = sourceOk && readingOk;
  return {
    valid,
    sourceOk,
    readingOk,
    coverOk,
    message: valid
      ? "Naberipika: Tumugon nang wasto ang pinagmulan at patutunguhang URL sa pagbabasa."
      : "Hindi maabot ang isa o higit pang URL ng pinagmulan. Kumpirmahin ang kawastuhan bago ilathala.",
  };
}

export async function fetchAuthorizedPublicDomainChapters(params: {
  sourceName: string;
  externalId: string;
  readingUrl: string;
  title: string;
}): Promise<Array<{ chapterNumber: number; title: string; content: string }>> {
  // Only extracts full text from explicitly authorized public-domain sources: Tagalog Wikisource or Public-Domain Internet Archive / Gutenberg .txt
  if (params.sourceName === "Tagalog Wikisource" || params.readingUrl.includes("tl.wikisource.org")) {
    const pageTitle = params.externalId.startsWith("tlws:")
      ? params.externalId.split(":").slice(2).join(":")
      : decodeURIComponent(params.readingUrl.split("/wiki/")[1] || params.title).replace(/_/g, " ");

    const apiUrl = `https://tl.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}&prop=text&redirects=1&format=json`;
    const res = await fetch(apiUrl, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { parse?: { text?: { "*"?: string } } };
    const text = stripHtml(data.parse?.text?.["*"] || "");
    if (!text || text.length < 120) return [];
    return splitTextIntoChapters(text, params.title);
  }

  if (
    (params.sourceName === "Project Gutenberg" || params.sourceName === "Internet Archive") &&
    params.externalId
  ) {
    const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(params.externalId)}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12000),
    });
    if (!metaRes.ok) return [];
    const meta = (await metaRes.json()) as {
      metadata?: { licenseurl?: string; rights?: string; year?: string | number; collection?: string | string[] };
      files?: Array<{ name: string; format?: string; size?: string }>;
    };
    const yearNum = meta.metadata?.year ? Number.parseInt(String(meta.metadata.year), 10) : null;
    const cols = Array.isArray(meta.metadata?.collection)
      ? meta.metadata?.collection
      : meta.metadata?.collection
        ? [meta.metadata.collection]
        : [];
    const isAllowed =
      cols.includes("gutenberg") ||
      params.externalId.endsWith("gut") ||
      Boolean(meta.metadata?.licenseurl?.includes("publicdomain")) ||
      String(meta.metadata?.rights || "").toLowerCase().includes("public domain") ||
      (yearNum !== null && !Number.isNaN(yearNum) && yearNum <= 1928);

    if (!isAllowed) return [];

    const txtFile =
      (meta.files || []).find((f) => f.name.endsWith("-8.txt")) ||
      (meta.files || []).find((f) => f.name.endsWith("-0.txt")) ||
      (meta.files || []).find((f) => f.name.endsWith(".txt") && !f.name.endsWith("_djvu.txt")) ||
      (meta.files || []).find((f) => f.name.endsWith("_djvu.txt"));

    if (!txtFile) return [];
    const txtRes = await fetch(
      `https://archive.org/download/${encodeURIComponent(params.externalId)}/${encodeURIComponent(txtFile.name)}`,
      { headers: HEADERS, signal: AbortSignal.timeout(20000) }
    );
    if (!txtRes.ok) return [];
    const buf = await txtRes.arrayBuffer();
    let raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    if (raw.includes("\uFFFD")) {
      raw = new TextDecoder("windows-1252").decode(buf);
    }
    // Strip Gutenberg header/footer boilerplate if present
    const startIdx = raw.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG/i);
    if (startIdx !== -1) {
      const afterLine = raw.indexOf("\n", startIdx);
      raw = raw.slice(afterLine + 1);
    }
    const endIdx = raw.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i);
    if (endIdx !== -1) {
      raw = raw.slice(0, endIdx);
    }
    const cleaned = raw.replace(/\r\n/g, "\n").trim();
    if (cleaned.length < 200) return [];
    return splitTextIntoChapters(cleaned.slice(0, 120000), params.title);
  }

  return [];
}

export function splitTextIntoChapters(
  text: string,
  fallbackTitle: string
): Array<{ chapterNumber: number; title: string; content: string }> {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  const chapterRegex = /^(?:KABANATA|CHAPTER|BAHAGI|AWIT|PANGKAT|I\.|II\.|III\.|IV\.|V\.)[^\n]{0,80}$/gim;
  const matches = [...normalized.matchAll(chapterRegex)];

  if (matches.length >= 2) {
    const chapters: Array<{ chapterNumber: number; title: string; content: string }> = [];
    for (let i = 0; i < Math.min(matches.length, 30); i++) {
      const start = matches[i].index ?? 0;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? normalized.length) : normalized.length;
      const chunk = normalized.slice(start, end).trim();
      const firstNewline = chunk.indexOf("\n");
      const title = firstNewline > 0 ? chunk.slice(0, firstNewline).trim() : matches[i][0].trim();
      const body = firstNewline > 0 ? chunk.slice(firstNewline + 1).trim() : chunk;
      if (body.length > 60) {
        chapters.push({
          chapterNumber: chapters.length + 1,
          title: title.slice(0, 120),
          content: body,
        });
      }
    }
    if (chapters.length >= 2) return chapters;
  }

  // Chunk into clean ~3,500-char reading sections on paragraph boundaries
  const paragraphs = normalized.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const chapters: Array<{ chapterNumber: number; title: string; content: string }> = [];
  let buffer: string[] = [];
  let charCount = 0;

  for (const para of paragraphs) {
    buffer.push(para.trim());
    charCount += para.length;
    if (charCount >= 3500 && chapters.length < 25) {
      const idx = chapters.length + 1;
      chapters.push({
        chapterNumber: idx,
        title: `${fallbackTitle} — Bahagi ${idx}`,
        content: buffer.join("\n\n"),
      });
      buffer = [];
      charCount = 0;
    }
  }

  if (buffer.length > 0) {
    const idx = chapters.length + 1;
    chapters.push({
      chapterNumber: idx,
      title: idx === 1 ? fallbackTitle : `${fallbackTitle} — Bahagi ${idx}`,
      content: buffer.join("\n\n"),
    });
  }

  return chapters;
}
