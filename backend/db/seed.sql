INSERT INTO users (name, email, password_hash, role)
VALUES ('MediTrack Demo Owner', 'demo.owner@meditrak.local', '!disabled-demo-account!', 'pharmacy_owner')
ON CONFLICT (email) DO NOTHING;

INSERT INTO pharmacies (owner_id, name, address, location, contact)
SELECT u.user_id, 'MediTrack Demo Pharmacy', '10 Example Road', 'Mumbai', '+91-00000-00000'
FROM users u
WHERE u.email = 'demo.owner@meditrak.local'
  AND NOT EXISTS (
    SELECT 1 FROM pharmacies p
    WHERE p.name = 'MediTrack Demo Pharmacy' AND p.address = '10 Example Road'
  );

UPDATE pharmacies
SET verification_status = 'verified'
WHERE name = 'MediTrack Demo Pharmacy'
  AND owner_id = (SELECT user_id FROM users WHERE email = 'demo.owner@meditrak.local');

INSERT INTO medicines (name, manufacturer, category)
SELECT 'Paracetamol 500 mg', 'Demo manufacturer', 'Pain relief'
WHERE NOT EXISTS (SELECT 1 FROM medicines WHERE name = 'Paracetamol 500 mg');

INSERT INTO inventory (pharmacy_id, medicine_id, quantity, price, updated_at)
SELECT p.pharmacy_id, m.medicine_id, 25, 10.00, NOW()
FROM pharmacies p
CROSS JOIN medicines m
WHERE p.name = 'MediTrack Demo Pharmacy'
  AND m.name = 'Paracetamol 500 mg'
ON CONFLICT (pharmacy_id, medicine_id) DO NOTHING;
