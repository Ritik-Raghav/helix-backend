export class AppError extends Error {
  constructor(status, code, message, { field, retryAfter } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.field = field;
    this.retryAfter = retryAfter;
  }
}
