import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_VERSION,
  DELETE_ACCOUNT_PATH,
  isDeleteConfirmationMatch,
  PRIVACY_POLICY_PATH,
  SUPPORT_EMAIL,
} from './appLegal';

test('isDeleteConfirmationMatch accepts HAPUS and DELETE regardless of casing or whitespace', () => {
  assert.equal(isDeleteConfirmationMatch('HAPUS'), true);
  assert.equal(isDeleteConfirmationMatch(' hapus '), true);
  assert.equal(isDeleteConfirmationMatch('DELETE'), true);
  assert.equal(isDeleteConfirmationMatch('delete'), true);
});

test('isDeleteConfirmationMatch rejects empty or partial confirmation inputs', () => {
  assert.equal(isDeleteConfirmationMatch(''), false);
  assert.equal(isDeleteConfirmationMatch('HAPU'), false);
  assert.equal(isDeleteConfirmationMatch('HAPUS AKUN'), false);
  assert.equal(isDeleteConfirmationMatch('YES'), false);
});

test('appLegal exposes valid Play Store legal routes and release metadata', () => {
  assert.match(APP_VERSION, /^v\d+\.\d+\.\d+$/);
  assert.equal(PRIVACY_POLICY_PATH, '/privacy-policy');
  assert.equal(DELETE_ACCOUNT_PATH, '/delete-account');
  assert.ok(SUPPORT_EMAIL.includes('@'));
});
