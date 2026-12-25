/** The ID that bKash (10 characters) and Nagad (8) show after a payment, as it is saved. */
export const normalizeTransactionId = (value: unknown) =>
  String(value ?? "").replace(/\s+/g, "").toUpperCase();

export const isTransactionId = (value: unknown) => /^[A-Z0-9]{8,12}$/.test(normalizeTransactionId(value));

export const TRANSACTION_ID_MESSAGE =
  "সঠিক Transaction ID দিন। টাকা পাঠানোর পর আসা মেসেজে ৮ থেকে ১০ অক্ষরের এই ID থাকে।";
