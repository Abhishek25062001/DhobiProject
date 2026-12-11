import User from '../models/User.js';
import Order from '../models/Order.js';
import SavedBag from '../models/SavedBag.js';
import Notification from '../models/Notification.js';

const FINISHED = ['DELIVERED', 'CANCELLED'];
export const deletionError = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

// Erases a customer's profile on their request (privacy policy: "account erasure … subject to
// statutory GST retention rules"). Orders are kept, because invoices must be retained; each order
// already carries its own customer snapshot. The login identity is released, so the same phone
// number or email can register again as a brand-new account.
export async function deleteCustomerAccount(user, { confirm } = {}) {
  if (user.role !== 'customer') throw deletionError('Staff accounts are removed by an administrator.', 403);
  if (confirm !== 'DELETE') throw deletionError('Confirm the deletion to continue.');
  if (await Order.exists({ customer: user._id, orderStatus: { $nin: FINISHED } })) {
    throw deletionError('You have an order in progress. Your account can be deleted once it is delivered or cancelled.', 409);
  }
  // Written directly: the phone field is immutable on the model, and it is the login identity.
  const result = await User.collection.updateOne(
    { _id: user._id, deletedAt: { $exists: false } },
    {
      $set: {
        name: 'Deleted customer',
        phone: `deleted-${user._id}`,
        isActive: false,
        addresses: [],
        alternatePhones: [],
        profileImage: { url: '', imageUrl: '', publicId: '' },
        deletedAt: new Date(),
      },
      $unset: { email: '', password: '', firebaseUid: '' },
    },
  );
  if (!result.modifiedCount) throw deletionError('This account has already been deleted.', 404);
  await Promise.all([SavedBag.deleteMany({ user: user._id }), Notification.deleteMany({ recipient: user._id })]);
}
