// Founder Seeding Script (NO PASSWORD, OTP + TOTP only)
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import { User } from '../models/index.js';
import * as totpService from '../services/totpService.js';
import { ROLES, ACCOUNT_STATUS } from '../config/constants.js';

async function seedFounder() {
  const email = (process.env.SEED_FOUNDER_EMAIL || envConfig.SEED_FOUNDER_EMAIL || '').toLowerCase().trim();

  if (!email) {
    throw new Error('SEED_FOUNDER_EMAIL environment variable is required to seed the founder account');
  }

  console.log(`[SEED FOUNDER] Connecting to database...`);
  await connectDB(envConfig.MONGODB_URI);

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[SEED FOUNDER] Account with email ${email} already exists (role: ${existing.role}).`);
    await disconnectDB();
    return;
  }

  // Generate TOTP Secret
  const plainSecret = totpService.generateTotpSecret();
  const encryptedSecret = totpService.encryptTotpSecret(plainSecret);
  const { plainCodes, hashedCodes } = totpService.generateRecoveryCodes(8);

  const founder = await User.create({
    email,
    role: ROLES.FOUNDER,
    name: 'Founder',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    preferredLanguage: 'ur',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
    isLocked: false,
    totpEnabled: true,
    totpSecret: encryptedSecret,
    recoveryCodes: hashedCodes
  });

  const otpauthUrl = totpService.getOtpAuthUrl({
    secret: plainSecret,
    email
  });

  console.log('\n============================================================');
  console.log('              FOUNDER ACCOUNT CREATED (PASSWORDLESS)         ');
  console.log('============================================================');
  console.log(` Email:        ${founder.email}`);
  console.log(` Role:         ${founder.role}`);
  console.log('------------------------------------------------------------');
  console.log(' Authenticator TOTP Setup Instructions:');
  console.log(` Base32 Secret: ${plainSecret}`);
  console.log(` Setup URL:     ${otpauthUrl}`);
  console.log(' (Scan this QR URL or enter the Secret manually in Google Authenticator)');
  console.log('------------------------------------------------------------');
  console.log(' Emergency Recovery Codes (Save these securely, shown only once):');
  plainCodes.forEach((code, idx) => {
    console.log(`  [${idx + 1}] ${code}`);
  });
  console.log('============================================================\n');

  await disconnectDB();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedFounder()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED FOUNDER FATAL]', err);
      process.exit(1);
    });
}

export default seedFounder;
