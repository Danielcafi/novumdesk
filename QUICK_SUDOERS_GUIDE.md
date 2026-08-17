# Quick Guide: Setting Up Passwordless Certbot

## 🎯 **Goal**

Allow your Node.js app to run `certbot` commands without a password.

## 📝 **Step-by-Step**

### **1. Find Your Username**

```bash
whoami
```

Note the output (e.g., `ubuntu`, `debian`, `yourname`)

### **2. Edit Sudoers File**

```bash
sudo visudo
```

### **3. Add This Line (at the end)**

Replace `YOUR_USERNAME` with what you got from step 1:

```
YOUR_USERNAME ALL=(ALL) NOPASSWD: /usr/bin/certbot
```

**Example:** If `whoami` shows `ubuntu`, add:
```
ubuntu ALL=(ALL) NOPASSWD: /usr/bin/certbot
```

### **4. Save and Exit**

- Press `Ctrl+X`
- Press `Y` (to confirm)
- Press `Enter` (to save)

### **5. Test It**

```bash
sudo certbot --version
```

If it runs without asking for password → ✅ Success!

## ⚠️ **Important Notes**

- **Always use `visudo`** (not `nano` or `vi` directly)
- **Replace `YOUR_USERNAME`** with your actual username
- **Only certbot** will work without password (other sudo commands still need password)

## 🔍 **Example**

If your Node.js process runs as user `ubuntu`:

```bash
# 1. Check username
whoami
# Output: ubuntu

# 2. Edit sudoers
sudo visudo

# 3. Add this line at the end:
ubuntu ALL=(ALL) NOPASSWD: /usr/bin/certbot

# 4. Save (Ctrl+X, Y, Enter)

# 5. Test
sudo certbot --version
# Should run without password prompt
```

That's it! Your SSL install button will now work. 🎉

