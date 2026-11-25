/**
 * Grades student answers according to ExaSecure's authoritative rules:
 * - Single-choice: Exactly 1 option selected matching the correct option.
 * - Multi-choice: Selected options must match the exact set of correct options.
 */
export const isAnswerCorrect = (question, selectedOptions) => {
  if (!question || !selectedOptions || !Array.isArray(selectedOptions) || selectedOptions.length === 0) {
    return false;
  }

  // Remove duplicates and sort
  const selectedSet = new Set(selectedOptions);
  if (selectedSet.size !== selectedOptions.length) {
    return false;
  }

  const correctOptions = question.options
    .filter(opt => opt.isCorrect)
    .map(opt => opt.optionNumber)
    .sort((a, b) => a - b);

  const selectedSorted = Array.from(selectedSet).sort((a, b) => a - b);

  if (question.questionType === 'MULTI') {
    if (correctOptions.length !== selectedSorted.length) return false;
    return correctOptions.every((val, index) => val === selectedSorted[index]);
  } else {
    // SINGLE choice
    return selectedSorted.length === 1 && selectedSorted[0] === correctOptions[0];
  }
};

export const gradeAttempt = (questions, answersMap) => {
  let score = 0;
  for (const q of questions) {
    const selected = answersMap[q._id.toString()] || [];
    if (isAnswerCorrect(q, selected)) {
      score++;
    }
  }
  return score;
};
