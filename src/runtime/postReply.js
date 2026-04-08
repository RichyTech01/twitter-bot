async function postReply(page, tweet, replyText) {
  await page.goto(tweet.url, {
    timeout: 60000,
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(3000);

  const replyButton = await page.waitForSelector('button[data-testid="reply"]', {
    timeout: 15000,
  });
  await replyButton.click();
  await page.waitForTimeout(1200);

  const textBox = await page.waitForSelector(
    'div[role="textbox"][contenteditable="true"]',
    { timeout: 15000 }
  );
  await textBox.click();
  await textBox.type(replyText, { delay: 10 });
  await page.waitForTimeout(700);

  const submitButton = page.getByRole("button", { name: /^(Reply|Post)$/i });
  await submitButton.waitFor({ state: "visible", timeout: 10000 });
  await submitButton.click();
  await page.waitForTimeout(2500);
}

module.exports = {
  postReply,
};
