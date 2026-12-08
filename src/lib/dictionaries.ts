import "server-only";

import type { InterfaceLanguage } from "@/lib/interface-language";

/**
 * Every piece of interface text, in both languages. A page reads its
 * dictionary on the server and hands a client component the entries it
 * needs, so the browser is sent one language, not both.
 *
 * `{page}` in an entry is where the component that shows it puts a number,
 * `{label}` where it puts a page label, and `{range}` where it puts a sheet
 * citation's rows (`4–9`).
 */
export type Dictionary = {
  metadata: { title: string; description: string };
  // `name` is the language's own name for itself: the switch on the other
  // language's page shows it.
  language: { name: string; switchLabel: string };
  signIn: {
    heading: string;
    introduction: string;
    username: string;
    password: string;
    submit: string;
    failed: string;
    signOut: string;
  };
  chat: {
    heading: string;
    introduction: string;
    conversation: string;
    question: string;
    answer: string;
    questionLabel: string;
    questionPlaceholder: string;
    send: string;
    scrollToLatest: string;
    steps: { searching: string; answering: string; other: string };
    page: string;
    pageWithLabel: string;
    row: string;
    rows: string;
    citationPanel: {
      close: string;
      loading: string;
      failed: string;
      rowNumber: string;
      noRows: string;
      truncated: string;
    };
    report: {
      download: string;
      // The downloaded file's name.
      fileName: string;
      // A citation as the file writes it: `{document}` and `{locator}` go
      // in it. Citations of one paragraph are joined by the separator.
      citation: string;
      citationSeparator: string;
    };
    refusalTitle: string;
    errorTitle: string;
    failed: string;
    conversations: {
      // Opens the list of earlier conversations.
      open: string;
      title: string;
      close: string;
      loading: string;
      failed: string;
      empty: string;
      start: string;
      // Reopening one.
      opening: string;
      notFound: string;
      openFailed: string;
    };
  };
};

// `satisfies` is what makes a text missing from one language a type error.
const dictionaries = {
  en: {
    metadata: {
      title: "Bilingual Doc Agent",
      description:
        "Answers about public documents in Arabic and English, each cited to its document and page.",
    },
    language: { name: "English", switchLabel: "Interface language" },
    signIn: {
      heading: "Sign in",
      introduction:
        "This is a demo. Sign in with the username and password you were given.",
      username: "Username",
      password: "Password",
      submit: "Sign in",
      failed: "The username or password is wrong.",
      signOut: "Sign out",
    },
    chat: {
      heading: "Ask the documents",
      introduction:
        "Ask a question in Arabic or English. Every sentence of the answer cites the document and page it rests on.",
      conversation: "Conversation",
      question: "Question",
      answer: "Answer",
      questionLabel: "Your question",
      questionPlaceholder: "Ask a question about the documents",
      send: "Send",
      scrollToLatest: "Scroll to the latest message",
      steps: {
        searching: "Searching the documents",
        answering: "Writing the answer",
        other: "Working",
      },
      page: "page {page}",
      pageWithLabel: "page {label} (page {page} of the file)",
      row: "row {range}",
      rows: "rows {range}",
      citationPanel: {
        close: "Close the document",
        loading: "Loading the document",
        failed: "The document could not be loaded. Close it and try again.",
        rowNumber: "Row",
        noRows: "The cited rows are empty in the sheet.",
        truncated:
          "Only the first rows of the cited range are shown: it has too many to show here.",
      },
      report: {
        download: "Download the report as Markdown",
        fileName: "report.md",
        citation: "{document}, {locator}",
        citationSeparator: "; ",
      },
      refusalTitle: "Not found in the documents",
      errorTitle: "This question could not be answered",
      failed:
        "The answer could not be loaded. Check your connection and try again.",
      conversations: {
        open: "Conversations",
        title: "Earlier conversations",
        close: "Close the list",
        loading: "Loading the conversations",
        failed:
          "The conversations could not be loaded. Close the list and try again.",
        empty: "No conversations yet. Ask a question to start one.",
        start: "New conversation",
        opening: "Loading the conversation",
        notFound: "This conversation was not found. Start a new one.",
        openFailed:
          "The conversation could not be loaded. Reload the page to try again.",
      },
    },
  },
  ar: {
    metadata: {
      title: "وكيل المستندات ثنائي اللغة",
      description:
        "إجابات عن المستندات العامة بالعربية والإنجليزية، مع ذكر المستند والصفحة لكل إجابة.",
    },
    language: { name: "العربية", switchLabel: "لغة الواجهة" },
    signIn: {
      heading: "تسجيل الدخول",
      introduction:
        "هذا عرض تجريبي. سجّل الدخول باسم المستخدم وكلمة المرور اللذين أُعطيتهما.",
      username: "اسم المستخدم",
      password: "كلمة المرور",
      submit: "تسجيل الدخول",
      failed: "اسم المستخدم أو كلمة المرور غير صحيحة.",
      signOut: "تسجيل الخروج",
    },
    chat: {
      heading: "اسأل عن المستندات",
      introduction:
        "اطرح سؤالاً بالعربية أو الإنجليزية. كل جملة في الإجابة تذكر المستند والصفحة التي تستند إليها.",
      conversation: "المحادثة",
      question: "السؤال",
      answer: "الإجابة",
      questionLabel: "سؤالك",
      questionPlaceholder: "اكتب سؤالاً عن المستندات",
      send: "إرسال",
      scrollToLatest: "الانتقال إلى أحدث رسالة",
      steps: {
        searching: "جارٍ البحث في المستندات",
        answering: "جارٍ كتابة الإجابة",
        other: "جارٍ العمل",
      },
      page: "صفحة {page}",
      pageWithLabel: "صفحة {label} (الصفحة {page} من الملف)",
      row: "الصف {range}",
      rows: "الصفوف {range}",
      citationPanel: {
        close: "إغلاق المستند",
        loading: "جارٍ تحميل المستند",
        failed: "تعذّر تحميل المستند. أغلقه ثم حاول مرة أخرى.",
        rowNumber: "الصف",
        noRows: "الصفوف المذكورة فارغة في الورقة.",
        truncated:
          "تُعرض الصفوف الأولى فقط من النطاق المذكور، فهو أطول من أن يُعرض هنا.",
      },
      report: {
        download: "تنزيل التقرير بصيغة Markdown",
        fileName: "تقرير.md",
        citation: "{document}، {locator}",
        citationSeparator: "؛ ",
      },
      refusalTitle: "لم يُعثر على الإجابة في المستندات",
      errorTitle: "تعذّرت الإجابة عن هذا السؤال",
      failed: "تعذّر تحميل الإجابة. تحقق من اتصالك ثم حاول مرة أخرى.",
      conversations: {
        open: "المحادثات",
        title: "المحادثات السابقة",
        close: "إغلاق القائمة",
        loading: "جارٍ تحميل المحادثات",
        failed: "تعذّر تحميل المحادثات. أغلق القائمة ثم حاول مرة أخرى.",
        empty: "لا توجد محادثات بعد. اطرح سؤالاً لتبدأ واحدة.",
        start: "محادثة جديدة",
        opening: "جارٍ تحميل المحادثة",
        notFound: "لم يُعثر على هذه المحادثة. ابدأ محادثة جديدة.",
        openFailed: "تعذّر تحميل المحادثة. أعد تحميل الصفحة لتحاول مرة أخرى.",
      },
    },
  },
} satisfies Record<InterfaceLanguage, Dictionary>;

export function getDictionary(language: InterfaceLanguage): Dictionary {
  return dictionaries[language];
}
