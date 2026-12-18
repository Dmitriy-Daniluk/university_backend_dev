import { UserRepository } from './internal/database/user.repository';
import { config } from './internal/config/config';

// Тестирование слоя доступа к данным
async function testDataAccess() {
  console.log('Тестирование слоя доступа к данным...');
  
  try {
    const userRepository = new UserRepository();
    
    // Проверка подключения к базе данных
    console.log('Проверка подключения к базе данных...');
    
    // Получение всех пользователей
    console.log('Получение всех пользователей...');
    const users = await userRepository.findAll();
    console.log(`Найдено пользователей: ${users.length}`);
    
    // Если пользователей нет, создаем тестового пользователя
    if (users.length === 0) {
      console.log('Создание тестового пользователя...');
      const newUser = await userRepository.create({
        email: 'test@example.com',
        password_hash: 'hashed_password_123',
        full_name: 'Тестовый пользователь',
        hourly_rate: 100.00,
        monthly_expenses: 2000.00,
        max_daily_hours: 8.0
      });
      console.log('Создан тестовый пользователь:', newUser);
      
      // Получение пользователя по ID
      console.log('Получение пользователя по ID...');
      const user = await userRepository.findById(newUser.id);
      console.log('Пользователь:', user);
      
      // Обновление пользователя
      console.log('Обновление пользователя...');
      const updatedUser = await userRepository.update(newUser.id, {
        full_name: 'Обновленный тестовый пользователь'
      });
      console.log('Обновленный пользователь:', updatedUser);
      
      // Удаление пользователя
      console.log('Удаление пользователя...');
      const deleted = await userRepository.delete(newUser.id);
      console.log('Пользователь удален:', deleted);
    } else {
      console.log('Пользователи уже существуют в базе данных');
    }
    
    console.log('Тестирование завершено успешно!');
    
  } catch (error) {
    console.error('Ошибка при тестировании слоя доступа к данным:', error);
    process.exit(1);
  }
}

// Запуск теста
testDataAccess();