import "server-only";
import { aiReady, runDeclarationCheck, type AiCheck } from "@/lib/ai/declaration";
import { escapeHtml, sendTelegram } from "@/lib/telegram";
import { latinName } from "@/lib/translit";
import { clientOverrides, saveAiDeclaration, teamOverrides, todayAlmaty } from "./declaration";
import { cabinetAdminUrl, displayName, getCabinet, managerLine, patchCabinet, writeClient, type Cabinet } from "./server";
import { declarationEvent } from "@/lib/chat/server";

const list = (xs: string[]) => xs.slice(0, 8).map((x) => `• ${escapeHtml(x)}`);

/**
 * Every field of the form must be filled for the declaration to be handed out (the signature date is set when the PDF
 * is made). Anything empty → «НЕ ГОТОВО» and the client sees what to add.
 */
const REQUIRED: [keyof AiCheck["fields"], string][] = [
  ["txtfDritteName", "Полное официальное название вуза на английском"],
  ["txtfDritteStr", "Адрес вуза: улица"],
  ["txtfDritteHausNr", "Адрес вуза: номер дома"],
  ["txtfDrittePlz", "Адрес вуза: почтовый индекс"],
  ["txtfDritteOrt", "Адрес вуза: город"],
  ["txtfDritteTel", "Телефон вуза"],
  ["txtfDritteEmail", "Email вуза"],
  ["txtfDritteWeb", "Официальный сайт вуза"],
  ["txtfPersonVorname", "Имя латиницей (как в загранпаспорте)"],
  ["txtfPersonNachname", "Фамилия латиницей (как в загранпаспорте)"],
  ["datePersonGebDatum", "Дата рождения"],
  ["txtfPersonNationalitaet", "Гражданство"],
  ["txtfStudiumFach", "Специальность"],
  ["txtfStudiumDauer", "Срок обучения (лет)"],
  ["dateStudiumSeit", "Дата зачисления"],
  ["dateStudiumEnde", "Ожидаемая дата окончания учёбы"],
  ["dateStudiumFerienVon", "Начало летних каникул 2027"],
  ["dateStudiumFerienBis", "Конец летних каникул 2027"],
  ["txtfUnterschriftOrt", "Город вуза (место подписи)"],
];

const uniKey = (s?: string) => (s ?? "").toLowerCase().replace(/non-?profit|n?c?jsc|ncjsc|njsc|named after|["«».,]/g, " ").replace(/\s+/g, " ").trim();

async function fillUniContacts(cab: Cabinet, ai: AiCheck) {
  const f = ai.fields;
  const d = (cab.data ?? {}) as Record<string, string | undefined>;
  if (!f.txtfDritteTel?.trim() && d.uniPhone?.trim()) f.txtfDritteTel = d.uniPhone.trim();
  if (!f.txtfDritteEmail?.trim() && d.uniEmail?.trim()) f.txtfDritteEmail = d.uniEmail.trim();
  // Filled now → no longer «missing».
  const drop = () => {
    ai.missing = ai.missing.filter((m) => !((f.txtfDritteTel?.trim() && /телефон вуза/i.test(m)) || (f.txtfDritteEmail?.trim() && /(email|почта) вуза/i.test(m))));
  };
  if ((f.txtfDritteTel?.trim() && f.txtfDritteEmail?.trim()) || !f.txtfDritteName?.trim()) return drop();
  const others = await writeClient().fetch<{ n?: string; tel?: string; mail?: string }[]>(
    `*[_type == "cabinet" && !(_id in path("drafts.**")) && _id != $id && defined(aiCheck.fields.txtfDritteName)]{"n": aiCheck.fields.txtfDritteName, "tel": aiCheck.fields.txtfDritteTel, "mail": aiCheck.fields.txtfDritteEmail}`,
    { id: cab._id }
  );
  const same = others.filter((o) => uniKey(o.n) === uniKey(f.txtfDritteName));
  const used: string[] = [];
  const tel = same.find((o) => o.tel?.trim())?.tel?.trim();
  const mail = same.find((o) => o.mail?.trim())?.mail?.trim();
  if (!f.txtfDritteTel?.trim() && tel) {
    f.txtfDritteTel = tel;
    used.push(`телефон ${tel}`);
  }
  if (!f.txtfDritteEmail?.trim() && mail) {
    f.txtfDritteEmail = mail;
    used.push(`почта ${mail}`);
  }
  if (used.length) ai.checks = [...ai.checks, `Взято из декларации другого студента этого вуза: ${used.join(", ")}`];
  drop();
}

/**
 * AI checks the documents. Ready → the declaration is made and the client can download it.
 * Not ready → the client sees what is missing. The result is stored on the cabinet for the manager.
 */
export async function checkAndBuildDeclaration(cabId: string, by: "client" | "manager"): Promise<AiCheck> {
  const cab = await getCabinet(cabId);
  if (!cab) throw new Error("cabinet not found");
  const ai = await runDeclarationCheck(cab, todayAlmaty());
  let ready = aiReady(ai.status);
  // What the team corrected in the questionnaire goes into the declaration as is.
  if (ready) {
    // Study/holiday dates as the client typed them; the team's corrections on top.
    const mine = clientOverrides(cab);
    const fromClient = Object.entries(mine).filter(([k, v]) => ai.fields[k as keyof typeof ai.fields] !== v);
    if (fromClient.length) {
      Object.assign(ai.fields, mine);
      ai.checks = [...ai.checks, `Как указал клиент в анкете: ${fromClient.map(([, v]) => v).join(", ")}`];
    }
    const over = teamOverrides(cab);
    const changed = Object.entries(over).filter(([k, v]) => ai.fields[k as keyof typeof ai.fields] !== v);
    if (changed.length) {
      Object.assign(ai.fields, over);
      ai.checks = [...ai.checks, `Взято из анкеты, исправленной командой: ${changed.map(([, v]) => v).join(", ")}`];
    }
  }
  // The university's phone / email: from the questionnaire, else from another client of the same university.
  if (ready) await fillUniContacts(cab, ai);
  // A declaration with empty fields is never handed out: the client is told what is missing instead.
  if (ready) {
    const empty = REQUIRED.filter(([k]) => !String(ai.fields[k] ?? "").trim());
    if (empty.length) {
      ready = false;
      ai.status = "НЕ ГОТОВО";
      const extra = empty.map(([, label]) => label).filter((label) => !ai.missing.some((m) => m.toLowerCase().includes(label.toLowerCase().slice(0, 12))));
      ai.missing = [...ai.missing, ...extra];
      const first = (ai.fields.txtfPersonVorname || cab.data?.firstName || "").trim();
      ai.clientMessage = `${first ? `${first}, здравствуйте! ` : "Здравствуйте! "}Декларацию пока сделать нельзя: в ней остались бы пустые поля. Добавьте, пожалуйста, то, что указано в списке «Чего не хватает» (данные о вузе можно взять в деканате или на сайте вуза), и отправьте анкету заново.`;
      ai.checks = [...ai.checks, `Декларацию не выдали: пустые поля — ${empty.map(([, label]) => label).join(", ")}`];
    }
  }
  // «Will the studies continue after the semester break?» — always «Yes».
  if (ready) ai.fields.rbtnStudiumFortsetzung = "Yes";
  // The name in the admin and the sheets: as in the passport (Latin, «Фамилия Имя», no patronymic).
  const passportName = cab.files?.passport?.path && ai.fields.txtfPersonNachname && ai.fields.txtfPersonVorname ? latinName(`${ai.fields.txtfPersonNachname} ${ai.fields.txtfPersonVorname}`) : "";
  await patchCabinet(cab._id, { aiCheck: ai, ...(passportName ? { clientName: passportName } : {}) });

  if (ready) {
    await saveAiDeclaration({ ...cab, aiCheck: ai } as Cabinet, ai);
    await declarationEvent(cab);
  }

  await sendTelegram([
    ready ? `<b>📝 ИИ сделал декларацию — ${ai.status}</b>` : "<b>⚠️ ИИ: декларацию выдать нельзя — НЕ ГОТОВО</b>",
    "",
    `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
    managerLine(cab),
    cab.data?.phone && `<b>Телефон:</b> ${escapeHtml(cab.data.phone)}`,
    ai.fields.txtfDritteName && `<b>Вуз:</b> ${escapeHtml(ai.fields.txtfDritteName)}`,
    by === "manager" ? "Проверку запустил менеджер." : "",
    ...(ai.missing.length ? ["", "<b>Чего не хватает:</b>", ...list(ai.missing)] : []),
    ...(ai.checks.length ? ["", "<b>Проверить:</b>", ...list(ai.checks)] : []),
    ready ? "\nКлиенту осталось подписать декларацию в деканате и загрузить скан." : "\nКлиент видит, что исправить, и отправит заново.",
    "",
    `📋 <a href="${cabinetAdminUrl(cab._id)}">Открыть клиента в админке</a>`,
  ]);
  return ai;
}

/** If the AI is down, the documents still reach the team. */
export async function notifyAiFailed(cab: Cabinet) {
  await sendTelegram([
    "<b>⚠️ ИИ не смог проверить документы</b>",
    "",
    `<b>Клиент:</b> ${escapeHtml(displayName(cab))}`,
    managerLine(cab),
    "Анкета и документы сохранены. Проверьте вручную или нажмите «Проверить ИИ заново» в админке.",
    "",
    `📋 <a href="${cabinetAdminUrl(cab._id)}">Открыть клиента в админке</a>`,
  ]);
}

export { patchCabinet };
