export class HealthRepository {
  public checkDatabaseConnection(): boolean {
    // В будущем здесь будет проверка соединения с PostgreSQL (с учетом RLS)
    return true;
  }
}