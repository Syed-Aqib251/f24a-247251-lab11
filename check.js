function checkLine(name, count, unitPrice, countKey) {
  if (typeof name !== "string" || name.trim() === "") {
    return { error: "Type a name." };
  }
  if (!Number.isSafeInteger(count) || count < 1 ||
      !Number.isSafeInteger(count * unitPrice)) {
    return { error: "Type a number." };
  }
  return { line: { name: name.trim(), [countKey]: count, money: count * unitPrice } };
}

module.exports = { checkLine };
