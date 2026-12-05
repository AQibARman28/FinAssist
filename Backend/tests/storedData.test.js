/**
 * Stored data keeps reading back across dependency updates.
 *
 * The other crypto and password tests create their data and read it back with
 * the same library versions, so they can't notice an update that changes how
 * existing data reads. The fixtures below were written once, on 2026-12-05,
 * by the code as it was then (argon2 0.44.0, mongoose 7.8.12) and are inserted
 * as raw documents, the way they sit in the database. Every later version of
 * argon2, mongoose or Node must still read them.
 *
 * Never regenerate these fixtures: that would make the test pass trivially.
 * The keys are test-only and protect nothing.
 */
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const F = {
    MASTER_ENCRYPTION_KEY: 'f664c5e256c975e6c16de7805ee0d3aa2d975c33b386ddadf5b6d30be5bc4740',
    EMAIL_HASH_SECRET: '34a8d980d2d0ac6312a302b38c365e65f422edd6c84670c131ce68333b9d6b64',
    USER_ID: '6560f1a2b3c4d5e6f7a8b901',
    LEGACY_ID: '6560f1a2b3c4d5e6f7a8b902',
    CATEGORY_ID: '6560f1a2b3c4d5e6f7a8b9c1',
    EXPENSE_ID: '6560f1a2b3c4d5e6f7a8b9e1',
    EMAIL: 'stored.data@example.com',
    NAME: 'Stored Data Fixture',
    PASSWORD: 'fixture password, never reused 2026',
    LEGACY_PASSWORD: 'legacy fixture password 2026',
    TOTP_SECRET: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    AMOUNT: 175.5,
    DESCRIPTION: 'Lunch at the canteen',
    NOTE: 'Split with Rafi; he owes half.',
    DATA_KEY: '8fcce3153e80edfd7ea70da8af38eb10760ef03a133ffc0003ecbbc927a6d7fe',
    user: {
        name: 'v2:fS42kLe0ow0LAyK5QdXdMgFXy64gSheacfgUQ7saWgFS0ZnglyFa8dpzNXmt0RA=',
        email: 'v2:s9X6wXM2Ggy0FCyw+QBFj64fyBlhfEvYu/pcQDMuV6CfeYXoHxzST31bmup63jjyl4xK',
        emailHash: '8836aa7d77bae9452247ddcd24f9079594acc71839f5c523a368e94faa89065e',
        password: '$argon2id$v=19$m=19456,t=2,p=1$N31WhR9JmTgZG8SLxmZMQg$gyBnjTwprDt+WFwUlmT8hzMVT9aPsvx/FbsGxNwTTg8',
        encryptedDataKey: 'mk2:941f10f6:RG5c/iNDfAwkitXwZC7jSVs/wWEeoy4OcSoMhNJ0OH7oSlEBtLLVFpRq+GGz7TQ39W9tUqChJmRAWMCNGUUpyU1FQK77EvX7Hp5YGtKudGcqPukWs7c5NS1OkiA=',
        twoFactorSecret: 'v2:NUIGsN1cIBZqG39HNkDCKJagsAUCUeQJVaLwoMROeBUGHylkzZFAu69X5dOA4QQtdTG7yC2gtsISxyZD',
        eccPublicKey: '-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE0wYAdINS9iqaaYOs82yX8agnPurg\np309pAHl4nMGo5NaWWg0psiThCYOyfk8aawCUIMcsVjIneCROKmsrW1URw==\n-----END PUBLIC KEY-----\n',
        encryptedEccPrivateKey: 'v2:XASEllL4q+TqFJC7+s+lFd/OWjiaVQ+WA6WlZucoD6VCovifG47KSTPdDStbinQvVeJxey4XXU6Kfk0n4gcUlH9HP/dA3t9CCnILOgPw+9vQ4/wGj0zt6mNPhUwI6XFcWmywdUMDWz4s36brxc9A6uUf30GxD6enrBPMkkk4YjxxnLSL8JOieZt60CEI1RbK2NQ1kNE0lbBQ+2a7iQtPwMwB7EqUms+jpOhBFxtnWpVgYbxjgQP2vU9NXt2g2ku9yQjt3yp1hlbnQw3ZY2B7EIsl7zDaWhwFVJr+Su6cIpUcAy849I5tv+WJVTj1RrcAOYJ0uiVGRr0wjs3u1+jSDl1lWSoekjHGuWXMsYQ='
    },
    legacyUserPassword: 'wrap$pbkdf2-sha256$10000$a3f1c29e7b8d4e60$32$$argon2id$v=19$m=19456,t=2,p=1$CH8vLSr6k7FFPFUVazHNVQ$I1feOM6NLKbe/lwBpuvrGfHf13dXcZOzWqNzJ04ZODw',
    expense: {
        description: 'v2:Ww1lTbhnk/teoGHm+xwHzhC+MGAjfMc6QwC8c2i2B7seRuc1JE7grcfbWunbJBUS',
        note: 'v2:ELpWN++hy8U1+YhpdAaShwXcDCc9IqXSHE1e8crKikTlYOM49RnorEzwdoxwIWi5PVAzNRoCz2WaHQ==',
        serverAttestation: 'MEUCICZ2NqxnWtan0nC+eF7gDNwC3Mk4+uAPamylAvkHOb5pAiEAxBHnEnih1hp0MfwXOI8dljv5+YTriXgHxbq1yjiQp+0='
    }
};

let mongo, User, Expense, enc, keyMgmt, signing, attestationPayload;

beforeAll(async () => {
    process.env.MASTER_ENCRYPTION_KEY = F.MASTER_ENCRYPTION_KEY;
    process.env.EMAIL_HASH_SECRET     = F.EMAIL_HASH_SECRET;
    delete process.env.MASTER_ENCRYPTION_KEY_PREVIOUS;

    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    User    = require('../models/User');
    Expense = require('../models/Expense');
    enc     = require('../utils/encryption');
    keyMgmt = require('../utils/keyManagement');
    signing = require('../utils/signing');
    ({ expense: attestationPayload } = require('../utils/attestationPayloads'));

    const oid = (hex) => new mongoose.Types.ObjectId(hex);
    const db = mongoose.connection.db;
    await db.collection('users').insertMany([
        {
            _id: oid(F.USER_ID),
            ...F.user,
            passwordHashScheme: 'argon2id',
            currency: 'BDT',
            emailVerified: true,
            twoFactorEnabled: true,
            twoFactorAlgorithm: 'sha1',
            keyVersion: 2,
            role: 'user',
            createdAt: new Date('2026-12-05T00:00:00Z'),
            __v: 0,
        },
        {
            _id: oid(F.LEGACY_ID),
            name: 'v2:not-read-here',
            email: 'v2:not-read-here',
            emailHash: 'legacy-fixture-hash',
            password: F.legacyUserPassword,
            passwordHashScheme: 'pbkdf2-argon2id',
            __v: 0,
        },
    ]);
    await db.collection('expenses').insertOne({
        _id: oid(F.EXPENSE_ID),
        user: oid(F.USER_ID),
        amount: F.AMOUNT,
        category: oid(F.CATEGORY_ID),
        description: F.expense.description,
        note: F.expense.note,
        serverAttestation: F.expense.serverAttestation,
        date: new Date('2026-12-01T00:00:00Z'),
        __v: 0,
    });
}, 60_000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

const loadUser = () => User.findById(F.USER_ID);
const dataKeyOf = async (user) => Buffer.from(await enc.masterDecrypt(user.encryptedDataKey), 'hex');

describe('data written before a dependency update still reads back', () => {
    test('the user is found by the email blind index', async () => {
        const user = await User.findOne({ emailHash: await enc.hashEmail(F.EMAIL) });
        expect(user).not.toBeNull();
        expect(String(user._id)).toBe(F.USER_ID);
    });

    test('the stored Argon2id password hash still verifies, and only for the right password', async () => {
        const user = await loadUser();
        expect(user.password.startsWith('$argon2id$')).toBe(true);
        await expect(user.comparePassword(F.PASSWORD)).resolves.toBe(true);
        await expect(user.comparePassword(`${F.PASSWORD}!`)).resolves.toBe(false);
    });

    test('the stored PBKDF2 hash wrapped in Argon2id still verifies, and only for the right password', async () => {
        const legacy = await User.findById(F.LEGACY_ID);
        await expect(legacy.comparePassword(F.LEGACY_PASSWORD)).resolves.toBe(true);
        await expect(legacy.comparePassword('not the legacy password')).resolves.toBe(false);
    });

    test('the wrapped data key unwraps with the master key that wrapped it', async () => {
        const user = await loadUser();
        expect(enc.needsRewrap(user.encryptedDataKey)).toBe(false);
        expect((await dataKeyOf(user)).toString('hex')).toBe(F.DATA_KEY);
    });

    test('encrypted user fields read back as the original text', async () => {
        const user = await loadUser();
        const dataKey = await dataKeyOf(user);
        await expect(enc.openField(user.name, dataKey, enc.FIELDS.userName, user._id)).resolves.toBe(F.NAME);
        await expect(enc.openField(user.email, dataKey, enc.FIELDS.userEmail, user._id)).resolves.toBe(F.EMAIL);
        await expect(enc.decrypt(user.twoFactorSecret, dataKey, enc.fieldContext(enc.FIELDS.userTotpSecret, user._id)))
            .resolves.toBe(F.TOTP_SECRET);
    });

    test('encrypted expense fields read back as the original text', async () => {
        const user = await loadUser();
        const dataKey = await dataKeyOf(user);
        const expense = await Expense.findById(F.EXPENSE_ID);
        await expect(enc.openField(expense.description, dataKey, enc.FIELDS.expenseDescription, user._id))
            .resolves.toBe(F.DESCRIPTION);
        await expect(signing.decryptNote(expense.note, user, dataKey, enc.FIELDS.expenseNote)).resolves.toBe(F.NOTE);
    });

    test('the stored private signing key still pairs with the stored public key', async () => {
        const user = await loadUser();
        const dataKey = await dataKeyOf(user);
        const privatePem = await enc.decrypt(user.encryptedEccPrivateKey, dataKey,
            enc.fieldContext(enc.FIELDS.userEccPrivateKey, user._id));
        const message = `pairing check ${crypto.randomUUID()}`;
        const signature = await keyMgmt.eccSign(message, privatePem);
        await expect(keyMgmt.eccVerify(message, signature, user.eccPublicKey)).resolves.toBe(true);
    });

    test('the stored attestation still verifies on read, and a changed amount does not', async () => {
        const user = await loadUser();
        const expense = await Expense.findById(F.EXPENSE_ID);
        await expect(signing.attestationStatus(attestationPayload(expense), expense.serverAttestation, user))
            .resolves.toBe('valid');
        const tampered = { amount: expense.amount + 1, category: expense.category };
        await expect(signing.attestationStatus(attestationPayload(tampered), expense.serverAttestation, user))
            .resolves.toBe('invalid');
    });
});
