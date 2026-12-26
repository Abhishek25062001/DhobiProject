import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';

import { ADMIN_LOCKED_STATUSES, adminStatusAllowed, adminStatusBlock, adminStatusChoices, ORDER_STATUS_OPTIONS } from '../../shared/orderStages.mjs';

const cod = status => ({ orderStatus: status, payment: { method: 'COD', status: 'PENDING' } });

test('the admin status control offers only what the API accepts', async t => {
  await t.test('each stage offers itself and the next stage, except where the next step has its own action', () => {
    assert.deepEqual(adminStatusChoices(cod('BOOKED')), ['BOOKED', 'CONFIRMED']);
    assert.deepEqual(adminStatusChoices(cod('CONFIRMED')), ['CONFIRMED', 'PICKUP_ASSIGNED']);
    assert.deepEqual(adminStatusChoices(cod('PICKUP_ASSIGNED')), ['PICKUP_ASSIGNED', 'OUT_FOR_PICKUP']);
    assert.deepEqual(adminStatusChoices(cod('OUT_FOR_PICKUP')), ['OUT_FOR_PICKUP'], 'pickup is recorded by the rider with the customer’s code');
    assert.deepEqual(adminStatusChoices(cod('PICKED_UP')), ['PICKED_UP', 'IN_WASHING']);
    assert.deepEqual(adminStatusChoices(cod('IN_WASHING')), ['IN_WASHING', 'IN_IRONING']);
    assert.deepEqual(adminStatusChoices(cod('IN_IRONING')), ['IN_IRONING', 'QUALITY_CHECK']);
    assert.deepEqual(adminStatusChoices(cod('QUALITY_CHECK')), ['QUALITY_CHECK', 'OUT_FOR_DELIVERY']);
    assert.deepEqual(adminStatusChoices(cod('OUT_FOR_DELIVERY')), ['OUT_FOR_DELIVERY'], 'delivery is recorded by the rider with the customer’s code');
  });
  await t.test('legacy status names are shown under their current name', () => {
    assert.deepEqual(adminStatusChoices(cod('ORDER_PLACED')), ['BOOKED', 'CONFIRMED']);
    assert.deepEqual(adminStatusChoices(cod('IN_WASH')), ['IN_WASHING', 'IN_IRONING']);
    assert.deepEqual(adminStatusChoices(cod('READY')), ['QUALITY_CHECK', 'OUT_FOR_DELIVERY']);
  });
  await t.test('closed and unpaid online orders cannot be changed, and say why', () => {
    for (const status of ['DELIVERED', 'CANCELLED']) {
      assert.match(adminStatusBlock(cod(status)), /closed/);
      assert.equal(adminStatusChoices(cod(status)).length, 1);
    }
    const unpaid = { orderStatus: 'BOOKED', payment: { method: 'ONLINE', status: 'PENDING' } };
    assert.match(adminStatusBlock(unpaid), /online payment/);
    assert.deepEqual(adminStatusChoices(unpaid), ['BOOKED']);
    assert.deepEqual(adminStatusChoices({ ...unpaid, payment: { method: 'ONLINE', status: 'PAID' } }), ['BOOKED', 'CONFIRMED']);
  });
  await t.test('the API rule refuses skips, steps back and locked statuses for every combination', () => {
    for (const from of ORDER_STATUS_OPTIONS) {
      const offered = adminStatusChoices(cod(from));
      for (const to of ORDER_STATUS_OPTIONS) {
        const allowed = adminStatusAllowed(cod(from), to);
        if (ADMIN_LOCKED_STATUSES.includes(to)) assert.equal(allowed, false, `${from} -> ${to}`);
        // Everything offered is accepted; nothing accepted is a skip.
        if (offered.includes(to) && to !== from && !adminStatusBlock(cod(from))) assert.equal(allowed, true, `${from} -> ${to} is offered`);
      }
    }
    assert.equal(adminStatusAllowed(cod('BOOKED'), 'PICKUP_ASSIGNED'), false, 'no skipping');
    assert.equal(adminStatusAllowed(cod('IN_IRONING'), 'IN_WASHING'), false, 'no stepping back');
    assert.equal(adminStatusAllowed(cod('PICKUP_ASSIGNED'), 'PICKUP_SCHEDULED'), true, 'an alias of the same stage is allowed');
    assert.equal(adminStatusAllowed(cod('BOOKED'), 'NOT_A_STATUS'), false);
  });
});

test('the API rate limit counts signed-in users per account', async () => {
  process.env.JWT_SECRET = 'rate-limit-test-secret';
  const { accountOrVisitorKey } = await import('../middleware/securityMiddleware.js');
  const request = headers => ({ headers, ip: '203.0.113.7', get: name => headers[name.toLowerCase()] });
  const token = jwt.sign({ id: 'user-42', role: 'customer' }, process.env.JWT_SECRET);

  assert.equal(accountOrVisitorKey(request({ authorization: `Bearer ${token}` })), 'account:user-42');
  assert.equal(accountOrVisitorKey(request({ cookie: `indodhobi_session=${token}` })), 'account:user-42');
  // Two people on one connection get separate allowances.
  const other = jwt.sign({ id: 'user-43', role: 'customer' }, process.env.JWT_SECRET);
  assert.notEqual(accountOrVisitorKey(request({ authorization: `Bearer ${other}` })), accountOrVisitorKey(request({ authorization: `Bearer ${token}` })));
  // A token this server did not sign, or an expired one, is counted by address like any visitor.
  const forged = jwt.sign({ id: 'user-42' }, 'someone-else');
  const expired = jwt.sign({ id: 'user-42', exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
  for (const bad of [forged, expired, 'not-a-token']) assert.doesNotMatch(accountOrVisitorKey(request({ authorization: `Bearer ${bad}` })), /^account:/);
  assert.doesNotMatch(accountOrVisitorKey(request({})), /^account:/);
});
