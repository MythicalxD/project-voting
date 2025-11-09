import bcrypt

password = "user123"  # 👈 choose your desired password

hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
print("✅ Hashed Password:")
print(hashed.decode())
