import { test } from 'node:test';
import assert from 'node:assert/strict';
import User from '../models/User.js';
import Order from '../models/Order.js';
import SavedBag from '../models/SavedBag.js';
import Notification from '../models/Notification.js';
import { contentTestHarness } from './contentTestHarness.mjs';

test('customer account deletion erases the profile, keeps orders and ends sessions', async t => {
  const { request } = await contentTestHarness(t);
  const customer = await User.findOne({ role: 'customer' });
  const remove = (body, role = 'customer') => request('/auth/account', { method: 'DELETE', body, role });
  await User.updateOne({ _id: customer._id }, { $push: { addresses: { flatAndBuilding: '1 Test', streetAndLandmark: 'Road', city: 'Delhi', pincode: '110001' } } });
  await SavedBag.collection.insertOne({ user: customer._id, items: [] });
  await Notification.collection.insertOne({ recipient: customer._id, title: 'Hello', message: 'Test' });
  const { insertedId: orderId } = await Order.collection.insertOne({ customer: customer._id, orderNumber: 'IDB-delete-test', orderStatus: 'BOOKED', customerSnapshot: { name: 'Test customer', phone: '9990000002' } });

  await t.test('needs explicit confirmation and a signed-in customer', async () => {
    assert.equal((await remove({})).status, 400);
    assert.equal((await request('/auth/account', { method: 'DELETE', body: { confirm: 'DELETE' } })).status, 401);
    assert.equal((await remove({ confirm: 'DELETE' }, 'admin')).status, 403);
    assert.equal((await User.findById(customer._id)).name, 'Test customer');
  });

  await t.test('is refused while an order is in progress', async () => {
    const response = await remove({ confirm: 'DELETE' });
    assert.equal(response.status, 409);
    assert.equal((await User.findById(customer._id)).email, 'customer@example.test');
  });

  await t.test('erases personal data but retains the order and its snapshot', async () => {
    await Order.collection.updateOne({ _id: orderId }, { $set: { orderStatus: 'DELIVERED' } });
    assert.equal((await remove({ confirm: 'DELETE' })).status, 200);
    const erased = await User.findById(customer._id).select('+password');
    assert.equal(erased.name, 'Deleted customer');
    assert.equal(erased.email, undefined);
    assert.equal(erased.password, undefined);
    assert.equal(erased.isActive, false);
    assert.equal(erased.addresses.length, 0);
    assert.ok(erased.deletedAt instanceof Date);
    assert.ok(!erased.phone.includes('9990000002'));
    assert.equal(await SavedBag.countDocuments({ user: customer._id }), 0);
    assert.equal(await Notification.countDocuments({ recipient: customer._id }), 0);
    const order = await Order.collection.findOne({ _id: orderId });
    assert.equal(order.customerSnapshot.name, 'Test customer');
  });

  await t.test('the old session stops working and the identity can register again', async () => {
    assert.equal((await request('/auth/me', { role: 'customer' })).status, 401);
    assert.equal((await remove({ confirm: 'DELETE' })).status, 401);
    const again = await request('/auth/register', { method: 'POST', body: { name: 'New person', email: 'customer@example.test', phone: '9990000002', password: 'another-test-password' } });
    assert.equal(again.status, 201);
    assert.notEqual(String(again.body.user._id), String(customer._id));
  });
});
