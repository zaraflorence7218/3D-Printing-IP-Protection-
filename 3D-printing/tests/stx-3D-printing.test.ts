import { describe, expect, it, beforeEach } from 'vitest';

const accounts = simnet.getAccounts();
const deployer = accounts.get('deployer')!;
const creator = accounts.get('wallet_1')!;
const licensee = accounts.get('wallet_2')!;
const transferRecipient = accounts.get('wallet_3')!;

/*
  Test Suite for 3D Printing IP Protection Contract
  Tests cover CAD file registration, licensing, print tracking, and transfers
*/

describe('CAD IP Protection Contract', () => {
  
  describe('CAD File Registration', () => {
    
    it('should successfully register a new CAD file', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('abc123def456hash789'),
          Cl.stringUtf8('3D Printer Gear'),
          Cl.stringUtf8('High-precision mechanical gear for 3D printers'),
          Cl.uint(1000000), // 1 STX license price
          Cl.uint(10), // max 10 prints
          Cl.uint(15), // 15% royalty
        ],
        creator
      );
      
      expect(result).toBeOk(Cl.uint(1)); // First file ID should be 1
    });

    it('should increment file ID for each new registration', () => {
      // Register first file
      simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('hash1'),
          Cl.stringUtf8('File 1'),
          Cl.stringUtf8('Description 1'),
          Cl.uint(500000),
          Cl.uint(5),
          Cl.uint(10),
        ],
        creator
      );

      // Register second file
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('hash2'),
          Cl.stringUtf8('File 2'),
          Cl.stringUtf8('Description 2'),
          Cl.uint(750000),
          Cl.uint(8),
          Cl.uint(20),
        ],
        creator
      );
      
      expect(result).toBeOk(Cl.uint(2)); // Second file ID should be 2
    });

    it('should fail if royalty percentage exceeds 50%', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('invalidhash'),
          Cl.stringUtf8('Invalid File'),
          Cl.stringUtf8('Should fail'),
          Cl.uint(1000000),
          Cl.uint(10),
          Cl.uint(51), // 51% royalty - should fail
        ],
        creator
      );
      
      expect(result).toBeErr(Cl.uint(107));
    });

    it('should store correct file metadata', () => {
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('testfilehash123'),
          Cl.stringUtf8('Test CAD Model'),
          Cl.stringUtf8('A test 3D model'),
          Cl.uint(2000000),
          Cl.uint(15),
          Cl.uint(25),
        ],
        creator
      );

      const fileId = registerResult.result.value;

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-cad-file',
        [Cl.uint(fileId)],
        creator
      );

      expect(result).toBeSome();
      const fileData = result.value.data;
      expect(fileData.creator).toBePrincipal(creator);
      expect(fileData['license-price']).toBeUint(2000000);
      expect(fileData['max-prints']).toBeUint(15);
      expect(fileData['royalty-percentage']).toBeUint(25);
      expect(fileData.active).toBeBool(true);
      expect(fileData['total-licenses-sold']).toBeUint(0);
    });
  });

  describe('License Purchase', () => {
    
    let fileId: number;

    beforeEach(() => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('licensetesthash'),
          Cl.stringUtf8('License Test File'),
          Cl.stringUtf8('File for license testing'),
          Cl.uint(1000000), // 1 STX
          Cl.uint(10),
          Cl.uint(15),
        ],
        creator
      );
      fileId = Number(result.value);
    });

    it('should successfully purchase a license', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [
          Cl.uint(fileId),
          Cl.uint(144), // ~1 day duration (144 blocks)
        ],
        licensee
      );
      
      expect(result).toBeOk(Cl.bool(true));
    });

    it('should create valid license data after purchase', () => {
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(1000)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeSome();
      const licenseData = result.value.data;
      expect(licenseData['prints-remaining']).toBeUint(10);
      expect(licenseData.active).toBeBool(true);
    });

    it('should increment total licenses sold', () => {
      // Purchase first license
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(1000)],
        licensee
      );

      // Check file data
      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-cad-file',
        [Cl.uint(fileId)],
        creator
      );

      expect(result).toBeSome();
      expect(result.value.data['total-licenses-sold']).toBeUint(1);
    });

    it('should fail to purchase license for inactive file', () => {
      // Deactivate the file
      simnet.callPublicFn(
        'cad-ip-protection',
        'toggle-file-status',
        [Cl.uint(fileId)],
        creator
      );

      // Try to purchase license
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(1000)],
        licensee
      );

      expect(result).toBeErr(Cl.uint(103)); // err-unauthorized
    });

    it('should fail to purchase license for non-existent file', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(9999), Cl.uint(1000)],
        licensee
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it('should transfer correct amounts to creator and platform', () => {
      const initialCreatorBalance = simnet.getAssetsMap().get('STX')?.get(creator) || 0;
      const initialContractBalance = simnet.getAssetsMap().get('STX')?.get(`${deployer}.cad-ip-protection`) || 0;

      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(1000)],
        licensee
      );

      const finalCreatorBalance = simnet.getAssetsMap().get('STX')?.get(creator) || 0;
      const finalContractBalance = simnet.getAssetsMap().get('STX')?.get(`${deployer}.cad-ip-protection`) || 0;

      // Creator should receive 95% (1000000 - 5% platform fee)
      expect(finalCreatorBalance).toBe(initialCreatorBalance + 950000);
      // Contract should hold 5% platform fee
      expect(finalContractBalance).toBe(initialContractBalance + 50000);
    });
  });

  describe('Print Recording', () => {
    
    let fileId: number;

    beforeEach(() => {
      // Register file
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('printhash'),
          Cl.stringUtf8('Print Test File'),
          Cl.stringUtf8('File for print testing'),
          Cl.uint(1000000),
          Cl.uint(5), // 5 prints max
          Cl.uint(10),
        ],
        creator
      );
      fileId = Number(registerResult.result.value);

      // Purchase license
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(10000)],
        licensee
      );
    });

    it('should successfully record a print', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(1)],
        licensee
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it('should decrement prints remaining after recording', () => {
      // Record first print
      simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(1)],
        licensee
      );

      // Check license
      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeSome();
      expect(result.value.data['prints-remaining']).toBeUint(4);
    });

    it('should record multiple prints correctly', () => {
      // Record 3 prints
      simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(1)], licensee);
      simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(2)], licensee);
      simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(3)], licensee);

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeSome();
      expect(result.value.data['prints-remaining']).toBeUint(2);
    });

    it('should fail when max prints exceeded', () => {
      // Use all 5 prints
      for (let i = 1; i <= 5; i++) {
        simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(i)], licensee);
      }

      // Try to print again
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(6)],
        licensee
      );

      expect(result).toBeErr(Cl.uint(106)); // err-max-prints-exceeded
    });

    it('should fail to record print without license', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(1)],
        transferRecipient // User without license
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it('should store print record correctly', () => {
      simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(1)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-print-record',
        [Cl.uint(fileId), Cl.principal(licensee), Cl.uint(1)],
        licensee
      );

      expect(result).toBeSome();
      expect(result.value.data.verified).toBeBool(true);
    });
  });

  describe('License Validation', () => {
    
    let fileId: number;

    beforeEach(() => {
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('validationhash'),
          Cl.stringUtf8('Validation Test'),
          Cl.stringUtf8('File for validation testing'),
          Cl.uint(1000000),
          Cl.uint(10),
          Cl.uint(10),
        ],
        creator
      );
      fileId = Number(registerResult.result.value);
    });

    it('should return false for non-existent license', () => {
      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'check-license-valid',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it('should return true for valid active license', () => {
      // Purchase license
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(10000)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'check-license-valid',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it('should return false when prints exhausted', () => {
      // Purchase license
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(10000)],
        licensee
      );

      // Use all prints
      for (let i = 1; i <= 10; i++) {
        simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(i)], licensee);
      }

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'check-license-valid',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeOk(Cl.bool(false));
    });
  });

  describe('File Status Management', () => {
    
    let fileId: number;

    beforeEach(() => {
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('statushash'),
          Cl.stringUtf8('Status Test'),
          Cl.stringUtf8('File for status testing'),
          Cl.uint(1000000),
          Cl.uint(10),
          Cl.uint(10),
        ],
        creator
      );
      fileId = Number(registerResult.result.value);
    });

    it('should toggle file status successfully', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'toggle-file-status',
        [Cl.uint(fileId)],
        creator
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it('should deactivate file when toggled', () => {
      simnet.callPublicFn(
        'cad-ip-protection',
        'toggle-file-status',
        [Cl.uint(fileId)],
        creator
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-cad-file',
        [Cl.uint(fileId)],
        creator
      );

      expect(result).toBeSome();
      expect(result.value.data.active).toBeBool(false);
    });

    it('should reactivate file when toggled twice', () => {
      simnet.callPublicFn('cad-ip-protection', 'toggle-file-status', [Cl.uint(fileId)], creator);
      simnet.callPublicFn('cad-ip-protection', 'toggle-file-status', [Cl.uint(fileId)], creator);

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-cad-file',
        [Cl.uint(fileId)],
        creator
      );

      expect(result).toBeSome();
      expect(result.value.data.active).toBeBool(true);
    });

    it('should fail when non-creator tries to toggle status', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'toggle-file-status',
        [Cl.uint(fileId)],
        licensee
      );

      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });
  });

  describe('License Transfer', () => {
    
    let fileId: number;

    beforeEach(() => {
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('transferhash'),
          Cl.stringUtf8('Transfer Test'),
          Cl.stringUtf8('File for transfer testing'),
          Cl.uint(1000000),
          Cl.uint(10),
          Cl.uint(10),
        ],
        creator
      );
      fileId = Number(registerResult.result.value);

      // Purchase license
      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(10000)],
        licensee
      );
    });

    it('should successfully transfer license', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'transfer-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        licensee
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it('should remove license from original owner after transfer', () => {
      simnet.callPublicFn(
        'cad-ip-protection',
        'transfer-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(licensee)],
        licensee
      );

      expect(result).toBeNone();
    });

    it('should create license for new owner after transfer', () => {
      simnet.callPublicFn(
        'cad-ip-protection',
        'transfer-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        transferRecipient
      );

      expect(result).toBeSome();
      expect(result.value.data['prints-remaining']).toBeUint(10);
    });

    it('should preserve prints remaining after transfer', () => {
      // Use some prints
      simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(1)], licensee);
      simnet.callPublicFn('cad-ip-protection', 'record-print', [Cl.uint(fileId), Cl.uint(2)], licensee);

      // Transfer license
      simnet.callPublicFn(
        'cad-ip-protection',
        'transfer-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        licensee
      );

      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        transferRecipient
      );

      expect(result).toBeSome();
      expect(result.value.data['prints-remaining']).toBeUint(8);
    });

    it('should fail to transfer non-existent license', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'transfer-license',
        [Cl.uint(fileId), Cl.principal(transferRecipient)],
        transferRecipient // User without license
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });
  });

  describe('Platform Fee Management', () => {
    
    it('should return default platform fee of 5%', () => {
      const { result } = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-platform-fee-percentage',
        [],
        deployer
      );

      expect(result).toBeOk(Cl.uint(5));
    });

    it('should update platform fee when called by owner', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'update-platform-fee',
        [Cl.uint(10)],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));

      const feeResult = simnet.callReadOnlyFn(
        'cad-ip-protection',
        'get-platform-fee-percentage',
        [],
        deployer
      );

      expect(feeResult).toBeOk(Cl.uint(10));
    });

    it('should fail to update fee when called by non-owner', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'update-platform-fee',
        [Cl.uint(10)],
        creator
      );

      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });

    it('should fail to set fee above 20%', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'update-platform-fee',
        [Cl.uint(21)],
        deployer
      );

      expect(result).toBeErr(Cl.uint(108));
    });
  });

  describe('Edge Cases and Security', () => {
    
    it('should handle zero price registration', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('freehash'),
          Cl.stringUtf8('Free File'),
          Cl.stringUtf8('A free CAD file'),
          Cl.uint(0), // Zero price
          Cl.uint(10),
          Cl.uint(0),
        ],
        creator
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it('should handle maximum royalty of 50%', () => {
      const { result } = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('maxroyaltyhash'),
          Cl.stringUtf8('Max Royalty File'),
          Cl.stringUtf8('File with maximum royalty'),
          Cl.uint(1000000),
          Cl.uint(10),
          Cl.uint(50), // 50% royalty - should succeed
        ],
        creator
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it('should handle single print license', () => {
      const registerResult = simnet.callPublicFn(
        'cad-ip-protection',
        'register-cad-file',
        [
          Cl.stringAscii('singleprhash'),
          Cl.stringUtf8('Single Print'),
          Cl.stringUtf8('Only one print allowed'),
          Cl.uint(500000),
          Cl.uint(1), // Only 1 print
          Cl.uint(10),
        ],
        creator
      );

      const fileId = Number(registerResult.result.value);

      simnet.callPublicFn(
        'cad-ip-protection',
        'purchase-license',
        [Cl.uint(fileId), Cl.uint(1000)],
        licensee
      );

      const printResult = simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(1)],
        licensee
      );

      expect(printResult.result).toBeOk(Cl.bool(true));

      // Second print should fail
      const secondPrint = simnet.callPublicFn(
        'cad-ip-protection',
        'record-print',
        [Cl.uint(fileId), Cl.uint(2)],
        licensee
      );

      expect(secondPrint.result).toBeErr(Cl.uint(106));
    });
  });
});