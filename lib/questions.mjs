export function userQuestions(value, claude = false) {
  if (!Array.isArray(value) || !value.length || value.length > 12) return [];
  const ids = new Set();
  const questions = value.flatMap((entry, index) => {
    const id = claude ? `q${index}` : entry?.id;
    if (typeof id !== 'string' || !id || id.length > 200 || ids.has(id) || typeof entry?.question !== 'string' || !entry.question.trim() || entry.question.length > 4000) return [];
    ids.add(id);
    const labels = new Set();
    const options = (Array.isArray(entry.options) ? entry.options.slice(0, 12) : []).flatMap((option) => {
      if (typeof option?.label !== 'string' || !option.label.trim() || option.label.length > 400 || labels.has(option.label)) return [];
      labels.add(option.label);
      return [{ label: option.label, description: typeof option.description === 'string' ? option.description.slice(0, 1000) : '' }];
    });
    return [{ id, question: entry.question, header: typeof entry.header === 'string' ? entry.header.slice(0, 150) : '', options,
      isOther: claude || entry.isOther === true || !options.length, isSecret: entry.isSecret === true, multiSelect: claude && entry.multiSelect === true }];
  });
  return questions.length === value.length ? questions : [];
}

export function validatedAnswers(questions, value, requireAll = false) {
  if (value === false) return false;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const entries = Object.entries(value);
  if (!entries.length || (requireAll && entries.length !== questions.length)) return;
  const answers = [];
  for (const [id, entry] of entries) {
    const question = questions.find((item) => item.id === id);
    const list = typeof entry === 'string' ? [entry] : entry;
    if (!question || !Array.isArray(list) || !list.length || list.length > (question.multiSelect ? question.options.length + 1 : 1)) return;
    if (list.some((answer) => typeof answer !== 'string' || !answer.trim() || answer.length > 2000 ||
        (!question.isOther && !question.options.some(({ label }) => label === answer)))) return;
    answers.push([id, [...new Set(list)]]);
  }
  return Object.fromEntries(answers);
}
