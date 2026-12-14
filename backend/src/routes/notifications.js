
import { Router } from 'express';
import { requireAuth } from './auth.js';
import { NotificationService } from '../../services/notification-service.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

// Get notification history
notificationsRouter.get('/', async (request, response, next) => {
  try {
    const notifications = await NotificationService.getNotifications(
      request.user.id
    );

    response.json({ notifications });
  } catch (error) {
    next(error);
  }
});

// Mark one notification as read
notificationsRouter.patch('/:id/read', async (request, response, next) => {
  try {
    const updated = await NotificationService.markAsRead(
      request.user.id,
      request.params.id
    );

    if (!updated) {
      return response.status(404).json({
        error: 'Notification not found or already read.',
      });
    }

    response.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Mark all notifications as read
notificationsRouter.patch('/read-all', async (request, response, next) => {
  try {
    const updated = await NotificationService.markAllAsRead(
      request.user.id
    );

    response.json({ success: true, updated });
  } catch (error) {
    next(error);
  }
});
