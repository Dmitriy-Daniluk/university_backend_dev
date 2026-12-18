// Функции для работы с задачами
document.addEventListener('DOMContentLoaded', function() {
    // Загрузка задач при загрузке страницы
    loadTasks();
    
    // Загрузка проектов для формы создания задачи
    loadProjectsForTaskForm();
    
    // Обработчик для кнопки создания задачи
    document.getElementById('add-task-btn').addEventListener('click', function() {
        openTaskModal();
    });
    
    // Закрытие модального окна
    document.querySelector('.close').addEventListener('click', function() {
        document.getElementById('task-modal').style.display = 'none';
    });
    
    // Закрытие модального окна при клике вне его
    window.addEventListener('click', function(event) {
        const modal = document.getElementById('task-modal');
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    // Обработчик формы создания/редактирования задачи
    document.getElementById('task-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveTask();
    });
});

// Загрузка задач из API
function loadTasks() {
    fetch('/api/v1/tasks')
        .then(response => response.json())
        .then(data => {
            const tableBody = document.getElementById('tasks-table-body');
            tableBody.innerHTML = '';
            
            data.data.forEach(task => {
                const row = document.createElement('tr');
                
                // Получение названия проекта (нужно будет улучшить)
                const projectTitle = getProjectTitle(task.project_id);
                
                row.innerHTML = `
                    <td>${task.id}</td>
                    <td>${task.title}</td>
                    <td>${projectTitle}</td>
                    <td>Не назначен</td>
                    <td><span style="color: ${getStatusColor(task.status)};">${getStatusText(task.status)}</span></td>
                    <td>${formatDate(task.deadline)}</td>
                    <td>
                        <button class="btn" onclick="editTask(${task.id})" style="padding: 0.4rem 1rem; font-size: 0.9rem;">Редактировать</button>
                        <button class="btn" onclick="deleteTask(${task.id})" style="padding: 0.4rem 1rem; font-size: 0.9rem;">Удалить</button>
                    </td>
                `;
                
                tableBody.appendChild(row);
            });
        })
        .catch(error => {
            console.error('Error loading tasks:', error);
            alert('Ошибка загрузки задач');
        });
}

// Загрузка проектов для формы создания задачи
function loadProjectsForTaskForm() {
    fetch('/api/v1/projects')
        .then(response => response.json())
        .then(data => {
            const projectSelect = document.getElementById('task-project');
            data.data.forEach(project => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.title;
                projectSelect.appendChild(option);
            });
        })
        .catch(error => {
            console.error('Error loading projects:', error);
        });
}

// Открытие модального окна для создания/редактирования задачи
function openTaskModal(taskId = null) {
    const modal = document.getElementById('task-modal');
    const form = document.getElementById('task-form');
    
    // Очистка формы
    form.reset();
    document.getElementById('task-id').value = '';
    
    if (taskId) {
        // Редактирование существующей задачи
        fetch(`/api/v1/tasks/${taskId}`)
            .then(response => response.json())
            .then(data => {
                const task = data.data;
                document.getElementById('task-id').value = task.id;
                document.getElementById('task-title').value = task.title;
                document.getElementById('task-project').value = task.project_id;
                document.getElementById('task-description').value = task.description;
                document.getElementById('task-status').value = task.status;
                if (task.deadline) {
                    document.getElementById('task-deadline').value = formatDateForInput(task.deadline);
                }
                modal.style.display = 'block';
            })
            .catch(error => {
                console.error('Error loading task:', error);
                alert('Ошибка загрузки задачи');
            });
    } else {
        // Создание новой задачи
        modal.style.display = 'block';
    }
}

// Сохранение задачи (создание или обновление)
function saveTask() {
    const taskId = document.getElementById('task-id').value;
    const taskData = {
        title: document.getElementById('task-title').value,
        project_id: document.getElementById('task-project').value,
        description: document.getElementById('task-description').value,
        status: document.getElementById('task-status').value,
        deadline: document.getElementById('task-deadline').value || null
    };

    const url = taskId ? `/api/v1/tasks/${taskId}` : '/api/v1/tasks';
    const method = taskId ? 'PUT' : 'POST';

    fetch(url, {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(taskData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.status === 'success') {
            alert(taskId ? 'Задача обновлена' : 'Задача создана');
            document.getElementById('task-modal').style.display = 'none';
            loadTasks(); // Обновляем таблицу задач
        } else {
            alert('Ошибка: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error saving task:', error);
        alert('Ошибка сохранения задачи');
    });
}

// Удаление задачи
function deleteTask(taskId) {
    if (confirm('Вы уверены, что хотите удалить эту задачу?')) {
        fetch(`/api/v1/tasks/${taskId}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            if (data.status === 'success') {
                alert('Задача удалена');
                loadTasks(); // Обновляем таблицу задач
            } else {
                alert('Ошибка удаления задачи');
            }
        })
        .catch(error => {
            console.error('Error deleting task:', error);
            alert('Ошибка удаления задачи');
        });
    }
}

// Редактирование задачи
function editTask(taskId) {
    openTaskModal(taskId);
}

// Вспомогательные функции
function getStatusColor(status) {
    switch(status) {
        case 'Done': return '#00c853'; // Зеленый
        case 'In_Progress': return '#ffab00'; // Оранжевый
        case 'Review': return '#2962ff'; // Синий
        case 'Backlog': return '#9e9e9e'; // Серый
        default: return '#ff1744'; // Красный
    }
}

function getStatusText(status) {
    switch(status) {
        case 'Todo': return 'Назначена';
        case 'In_Progress': return 'В процессе';
        case 'Review': return 'На проверке';
        case 'Done': return 'Завершена';
        case 'Backlog': return 'В очереди';
        default: return status;
    }
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU');
}

function formatDateForInput(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
}

// Получение названия проекта (в реальном приложении нужно сделать отдельный метод)
function getProjectTitle(projectId) {
    // В реальном приложении здесь должен быть вызов API для получения названия проекта
    // Для демо-версии возвращаем заглушку
    const projectTitles = {
        1: 'Проект 1',
        2: 'Проект 2', 
        3: 'Проект 3'
    };
    return projectTitles[projectId] || 'Неизвестный проект';
}