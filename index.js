// const express = require('express');
// const bodyParser = require('body-parser');
// const mysql = require('mysql2');
// require('dotenv').config();

// const app = express();
// const port = 3000;





// Sepetmber<>
const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const port = 3000;

//  Serve uploaded images and public assets
app.use('/uimage', express.static(path.join(__dirname, 'public', 'uimage')));
app.use(express.static(path.join(__dirname, 'public')));




// --- Ensure upload directory exists and multer storage ---
const UPLOAD_DIR = path.join(__dirname, 'public', 'uimage');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const safeName = file.originalname.replace(/\s+/g, '_');
    const uniqueName = Date.now() + '_' + safeName;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// september </>








app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  dateStrings: process.env.DB_DATE_STRINGS === 'true' ? ['DATE', 'DATETIME'] : false
});

db.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err.stack);
    return;
  }
  console.log('Connected to database.');
});

app.get('/', (req, res) => {
  res.send('Welcome to Spare Parts Shop System!');
});

app.get('/login', (req, res) => {
  res.sendFile(__dirname + '/public/login.html');
});


// app.post('/login', (req, res) => {
//   const { username, password } = req.body;
//   const sql = 'SELECT * FROM users WHERE username = ? AND password = ?';

//   db.query(sql, [username, password], (err, results) => {
//     if (err) {
//       console.error('Database error:', err);
//       return res.status(500).json({ success: false, message: 'Database error!' });
//     }

//     // if (results.length > 0) {
//     //   res.json({ success: true });
//     // } else {
//     //   res.status(401).json({ success: false, message: 'Invalid Credentials!' });
//     // }

//     if (results.length > 0) {
//       // 🟢 Add notification when user logs in
//       const loginUsername = results[0].username;
//       const message = `${loginUsername} logged in`;
//       const type = 'login';

//       db.query(
//         // 'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
//         // [message, loginUsername, type],

//         'INSERT INTO notifications (message, username, type, is_read) VALUES (?, ?, ?, 0)',
//         [message, loginUsername, type],

//         (err) => {
//           if (err) {
//             console.error('Failed to insert login notification:', err);
//           }
//         }
//       );

//       res.json({ success: true });
//     } else {
//       res.status(401).json({ success: false, message: 'Invalid Credentials!' });
//     }




//   });
// });



app.post('/login', (req, res) => {
  const { username, password } = req.body;

  // Check if any user is already logged in
  const checkSql = 'SELECT * FROM users WHERE is_logged_in = 1';
  db.query(checkSql, (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Error checking login status:', checkErr);
      return res.status(500).json({ success: false, message: 'Database error!' });
    }

    // If someone is already logged in
    if (checkResults.length > 0) {
      return res.status(403).json({ success: false, message: 'System already in use. Please wait for logout.' });
    }

    // Now validate credentials
    const sql = 'SELECT * FROM users WHERE username = ? AND password = ?';
    db.query(sql, [username, password], (err, results) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Database error!' });
      }

      if (results.length > 0) {
        // ✅ Set is_logged_in = 1 for this user
        db.query('UPDATE users SET is_logged_in = 1 WHERE username = ?', [username]);

        // 🔔 Add login notification
        const message = `${username} logged in`;
        db.query(
          'INSERT INTO notifications (message, username, type, is_read) VALUES (?, ?, ?, 0)',
          [message, username, 'login']
        );

        res.json({ success: true });
      } else {
        res.status(401).json({ success: false, message: 'Invalid Credentials!' });
      }
    });
  });
});





// 🛡️ Logout API to add notification
// app.post('/logout', (req, res) => {
//   const { username } = req.body;
//   const message = `${username} logged out`;
//   db.query(
//     'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
//     [message, username, 'logout'],
//     (err) => {
//       if (err) {
//         console.error('Failed to insert logout notification:', err);
//         return res.status(500).json({ success: false });
//       }
//       res.json({ success: true });
//     }
//   );
// });

app.post('/logout', (req, res) => {
  const { username } = req.body;

  const message = `${username} logged out`;
  db.query(
    'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
    [message, username, 'logout'],
    (err) => {
      if (err) {
        console.error('Failed to insert logout notification:', err);
        return res.status(500).json({ success: false });
      }

      // ✅ Mark user as logged out
      db.query('UPDATE users SET is_logged_in = 0 WHERE username = ?', [username], (err) => {
        if (err) {
          console.error('Failed to update logout status:', err);
          return res.status(500).json({ success: false });
        }

        res.json({ success: true });
      });
    }
  );
});








// 🟢 Backend Code for Product Management

// 🟢 Serve Products Data as JSON API
app.get('/api/products', (req, res) => {
  const sql = 'SELECT * FROM products';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Database error!' });
    } else {
      // Ensure price format is always two decimal places and append "Rs"
      const formattedResults = results.map(product => ({
        ...product,
        price: parseFloat(product.price).toFixed(2) // Ensure 2 decimal places
      }));
      res.json(formattedResults);
    }
  });
});


// 🟢 Get Single Product by ID for Edit Page
app.get('/api/products/:id', (req, res) => {
  const productId = req.params.id;
  const sql = 'SELECT * FROM products WHERE id = ?';

  db.query(sql, [productId], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Database error!' });
    } else if (results.length === 0) {
      res.status(404).json({ error: 'Product not found!' });
    } else {
      res.json(results[0]);
    }
  });
});



// 🟢 Add Product to Database
// app.post('/add-product', (req, res) => {
//   const { name, retail_price, price, stock, image, description, product_code } = req.body;

//   const sql = 'INSERT INTO products (name, retail_price, price, stock, image, description, product_code) VALUES (?, ?, ?, ?, ?, ?, ?)';
//   db.query(sql, [name, retail_price, price, stock, image, description, product_code], (err) => {
//     if (err) {
//       console.error('Database error:', err);
//       res.send(`
//         <script>
//           alert('Failed to add product!');
//           window.location.href = '/Management';
//         </script>
//       `);
//     } else {
//       res.send(`
//         <script>
//           alert('Product Added Successfully!');
//           window.location.href = '/Management';
//         </script>
//       `);
//     }
//   });
// });


// (if we need we can change it in future)







// 🟢 Add Product to Database
app.post('/add-product', upload.single('image'), (req, res) => {

  const { name, cost_price, discount, price, stock, description, product_code, batch_no, expiry_date, reorder_level } = req.body;




  // Determine image path: uploaded file wins, fallback to body.image (if present), else default
  let imagePath = '/uimage/default.jpg';
  if (req.file && req.file.filename) {
    imagePath = '/uimage/' + req.file.filename;
  } else if (req.body.image && req.body.image.trim()) {
    const candidate = req.body.image.trim();
    imagePath = candidate.startsWith('/') ? candidate : '/' + candidate;
  }



  const sql = `
  INSERT INTO products (name, cost_price, discount, price, stock, image, description, product_code, batch_no, expiry_date, reorder_level)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;
  db.query(sql, [name, cost_price, discount || 0, price, stock, imagePath, description, product_code, batch_no || null, expiry_date || null, reorder_level || 0]
    , (err) => {



      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Database error!' });
      }







      // ✅ Add notification: product added
      // const message = `Product added: ${product_code}`;
      const message = `Product added: ${product_code} (Batch: ${batch_no || 'N/A'})`;
      const type = 'add-product';
      db.query(
        'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
        [message, 'system', type],
        (err) => {
          if (err) {
            console.error('Failed to insert product added notification:', err);
          }
        }
      );

      res.json({ success: true, message: 'Product added successfully!' });
    });
});






// // 🟢 Delete Product by ID
// app.delete('/delete-product/:id', (req, res) => {
//   const productId = req.params.id;

//   // 🟢 First get product_code to include in notification
//   // const getCodeSql = 'SELECT product_code FROM products WHERE id = ?';
//   const getCodeSql = 'SELECT product_code, batch_no FROM products WHERE id = ?';
//   db.query(getCodeSql, [productId], (err, results) => {
//     if (err) {
//       console.error('Database error (fetching product code):', err);
//       return res.status(500).json({ success: false, message: 'Failed to delete product.' });
//     }
//     if (results.length === 0) {
//       return res.status(404).json({ success: false, message: 'Product not found.' });
//     }

//     const productCode = results[0].product_code;
//     // const productCode = results[0].product_code;
//     const batchNo = results[0].batch_no;


//     const sql = 'DELETE FROM products WHERE id = ?';
//     db.query(sql, [productId], (err) => {
//       if (err) {
//         console.error('Database error:', err);
//         return res.status(500).json({ success: false, message: 'Failed to delete product.' });
//       }

//       // 🟢 Insert notification after successful delete
//       // const message = `Product deleted: ${productCode}`;
//       const message = `Product deleted: ${productCode} (Batch: ${batchNo || 'N/A'})`;

//       db.query(
//         'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
//         [message, 'system', 'product_deleted'],
//         (err) => {
//           if (err) {
//             console.error('Failed to insert delete product notification:', err);
//           }
//         }
//       );

//       res.json({ success: true, message: 'Product deleted successfully!' });
//     });
//   });
// });



// 🟢 Delete Product by ID + Delete matching purchase
app.delete('/delete-product/:id', (req, res) => {
  const productId = req.params.id;

  const getCodeSql = 'SELECT product_code, batch_no FROM products WHERE id = ?';
  db.query(getCodeSql, [productId], (err, results) => {
    if (err) {
      console.error('Database error (fetching product code):', err);
      return res.status(500).json({ success: false, message: 'Failed to delete product.' });
    }
    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const productCode = results[0].product_code;
    const batchNo = results[0].batch_no;

    // ✅ STEP 1: Delete product from products table
    const sql = 'DELETE FROM products WHERE id = ?';
    db.query(sql, [productId], (err) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Failed to delete product.' });
      }

      // ✅ STEP 2: Delete matching purchase from purchases table
      const deletePurchaseSql = 'DELETE FROM purchases WHERE product_code = ? AND batch_no = ?';
      db.query(deletePurchaseSql, [productCode, batchNo], (purchaseErr) => {
        if (purchaseErr) {
          console.error('Warning: Failed to delete matching purchase:', purchaseErr);
          // Continue anyway, product is already deleted
        }

        // ✅ STEP 3: Add notification
        const message = `Product deleted: ${productCode} (Batch: ${batchNo || 'N/A'})`;
        db.query(
          'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
          [message, 'system', 'product_deleted'],
          (err) => {
            if (err) {
              console.error('Failed to insert delete product notification:', err);
            }
          }
        );

        res.json({ success: true, message: 'Product deleted successfully!' });
      });
    });
  });
});










// 🟢 Update Product by ID (✅ Fixed Data Type Handling)
app.post('/update-product/:id', upload.single('image'), (req, res) => {
  const productId = req.params.id;


  // let { name, cost_price, discount, price, stock, description, product_code, expiry_date, reorder_level } = req.body;
  let { name, cost_price, discount, price, stock, description, product_code, batch_no, expiry_date, reorder_level } = req.body;







  let imagePath = '/uimage/default.jpg';

  // ✅ If new file uploaded → use it
  if (req.file && req.file.filename) {
    imagePath = '/uimage/' + req.file.filename;
  }
  // ✅ Else if existingImage provided → keep it safely
  else if (req.body.existingImage) {
    const existing = Array.isArray(req.body.existingImage)
      ? req.body.existingImage[0]
      : req.body.existingImage;

    if (typeof existing === 'string' && existing.trim() !== '') {
      imagePath = existing.trim();
    }
  }





  // Convert to correct data types
  cost_price = parseFloat(cost_price);
  discount = parseFloat(discount) || 0;
  price = parseFloat(price);
  stock = parseInt(stock);


  if (isNaN(price) || isNaN(stock) || isNaN(cost_price)) {
    return res.status(400).json({ success: false, message: 'Invalid price, stock or cost price value.' });
  }




  const sql = `
  UPDATE products 
  SET name = ?, cost_price = ?, discount = ?, price = ?, stock = ?, image = ?, description = ?, product_code = ?, batch_no = ?, expiry_date = ?, reorder_level = ?
  WHERE id = ?

`;

  db.query(sql, [name, cost_price, discount, price, stock, imagePath, description, product_code, batch_no || null, expiry_date, reorder_level || 0, productId]
    , (err, result) => {



      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Failed to update product.' });
      } else if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
      } else {
        // ✅ Insert notification for product updated
        const message = `Product updated: ${product_code} (Batch: ${batch_no || 'N/A'})`;
        const type = 'product_updated';
        db.query('INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
          [message, 'system', type],
          (notifErr) => {
            if (notifErr) console.error('Failed to insert product update notification:', notifErr);
          });

        res.json({ success: true, message: 'Product updated successfully!' });
      }
    });
});










// september

/*  
  🔥🔥🔥 NEW CODE ADDED BELOW 🔥🔥🔥  
*/

// 🟢 Backend Code for Client Management
// 🟢 Get all clients
app.get('/api/clients', (req, res) => {
  const sql = 'SELECT * FROM clients';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Database error!' });
    } else {
      res.json(results);
    }
  });
});


// september









// 🟢 Get a single client by ID
app.get('/api/clients/:id', (req, res) => {
  const clientId = req.params.id;
  const sql = 'SELECT * FROM clients WHERE id = ?';

  db.query(sql, [clientId], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Database error!' });
    } else if (results.length === 0) {
      res.status(404).json({ error: 'Client not found!' });
    } else {
      res.json(results[0]);
    }
  });
});




// October

// 🟢 Check if a contact number already exists (for add/edit validation)
app.get('/check-contact/:contact', (req, res) => {
  const contact = req.params.contact;
  const sql = 'SELECT id FROM clients WHERE contact = ?';
  db.query(sql, [contact], (err, results) => {
    if (err) {
      console.error('Error checking contact:', err);
      return res.status(500).json({ success: false, message: 'Database error while checking contact.' });
    }
    res.json({ exists: results.length > 0 });
  });
});


// October








// september




// september

// october

// 🟢 Add new client (with contact uniqueness check)
app.post('/add-client', upload.single('photo'), (req, res) => {
  const { nic, name, contact, address } = req.body;

  // Determine photo path (uploaded file wins, fallback to default)
  const photoPath = (req.file && req.file.filename) ? '/uimage/' + req.file.filename : '/uimage/default.jpg';

  // ✅ Check if contact already exists
  const checkSql = 'SELECT id FROM clients WHERE contact = ?';
  db.query(checkSql, [contact], (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Database check error:', checkErr);
      return res.status(500).json({ success: false, message: 'Database error while checking contact.' });
    }

    if (checkResults.length > 0) {
      return res.status(400).json({ success: false, message: 'This contact number already exists. Please use a unique contact.' });
    }

    // Proceed to insert
    const sql = 'INSERT INTO clients (nic, name, contact, address, photo) VALUES (?, ?, ?, ?, ?)';
    db.query(sql, [nic, name, contact, address, photoPath], (err) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Failed to add client.' });
      }

      // Insert notification
      const loggedInUser = name;
      const message = `Client added: ${nic}`;
      const type = 'add-client';

      db.query(
        'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
        [message, loggedInUser, type],
        (notifErr) => {
          if (notifErr) {
            console.error('Failed to insert notification:', notifErr);
          }
          res.json({ success: true, message: 'Client added successfully!' });
        }
      );
    });
  });
});





// october













// 🟢 Delete client by ID
app.delete('/delete-client/:id', (req, res) => {
  const clientId = req.params.id;

  // First, get the NIC to show in notification
  db.query('SELECT nic FROM clients WHERE id = ?', [clientId], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ success: false, message: 'Database error.' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found.' });
    }

    const nic = results[0].nic;

    // Now delete the client
    db.query('DELETE FROM clients WHERE id = ?', [clientId], (err) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Failed to delete client.' });
      }

      // 🟢 Insert notification
      const message = `Client ${nic} deleted`;
      const type = 'client_deleted';
      db.query(
        'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
        [message, nic, type],
        (err) => {
          if (err) {
            console.error('Failed to insert delete notification:', err);
          }
        }
      );

      res.json({ success: true, message: 'Client deleted successfully!' });
    });
  });
});
















// september


// October

// 🟢 Update Client by ID (with unique contact check)
app.post('/update-client/:id', upload.single('photo'), (req, res) => {
  const clientId = req.params.id;
  const { nic, name, contact, address } = req.body;

  // Determine photo path
  let photoPath = '/uimage/default.jpg';
  if (req.file && req.file.filename) {
    photoPath = '/uimage/' + req.file.filename;
  } else if (req.body.existingPhoto) {
    const existing = Array.isArray(req.body.existingPhoto)
      ? req.body.existingPhoto[0]
      : req.body.existingPhoto;
    if (typeof existing === 'string' && existing.trim() !== '') {
      photoPath = existing.trim();
    }
  }

  // ✅ Check if another client already uses this contact
  const checkSql = 'SELECT id FROM clients WHERE contact = ? AND id != ?';
  db.query(checkSql, [contact, clientId], (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Database check error:', checkErr);
      return res.status(500).json({ success: false, message: 'Database error while checking contact.' });
    }

    if (checkResults.length > 0) {
      return res.status(400).json({ success: false, message: 'Another client already uses this contact number.' });
    }

    // Proceed to update safely
    const sql = 'UPDATE clients SET nic = ?, name = ?, contact = ?, address = ?, photo = ? WHERE id = ?';
    db.query(sql, [nic, name, contact, address, photoPath, clientId], (err, result) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, message: 'Failed to update client.' });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Client not found!' });
      }

      // Notification
      const notifMsg = `Client with NIC ${nic} updated`;
      db.query(
        'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
        [notifMsg, nic, 'client_updated'],
        (notifErr) => {
          if (notifErr) {
            console.error('Failed to insert client updated notification:', notifErr);
          }
          res.json({ success: true, message: 'Client updated successfully!' });
        }
      );
    });
  });
});



// October




// 🟢 Get all users for Cashier dropdown
app.get('/api/users', (req, res) => {
  const sql = 'SELECT id, username FROM users';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      res.status(500).json({ error: 'Database error!' });
    } else {
      res.json(results);
    }
  });
});




// ✅ API to get clients (shown as Customer in UI)
app.get('/api/clients', (req, res) => {
  const sql = 'SELECT id, name FROM clients';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(results);
  });
});








// 🟢 Get all products (with batch fields for invoice)
app.get('/api/products', (req, res) => {
  const sql = 'SELECT id, name, price, stock, cost_price, product_code, discount, batch_no, expiry_date FROM products';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(results);
  });
});







// 🧾 Get latest invoice number
app.get('/api/invoice/latest', (req, res) => {
  const sql = 'SELECT invoice_number FROM invoices ORDER BY id DESC LIMIT 1';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Failed to fetch invoice number' });
    }

    if (results.length === 0) {
      return res.json({ latest: 0 }); // No invoices yet
    }

    const lastInvoice = results[0].invoice_number;
    const numberPart = parseInt(lastInvoice.replace('MVL', ''), 10);
    res.json({ latest: numberPart });
  });
});








// 🆕 API: Calculate Batch Split (FIFO Logic)
app.get('/api/calculate-batch-split', (req, res) => {
  const { productName, quantity } = req.query;

  if (!productName || !quantity) {
    return res.status(400).json({ success: false, message: 'Missing productName or quantity' });
  }

  const requestedQty = parseInt(quantity);

  // ✅ STEP 1: Get all batches for this product name (non-expired, ordered by batch_no numerically for FIFO)
  const sql = `
    SELECT id, name, product_code, batch_no, price, cost_price, discount, stock, expiry_date
    FROM products
    WHERE name = ?
      AND (expiry_date IS NULL OR expiry_date >= CURDATE())
    ORDER BY 
      CAST(SUBSTRING(batch_no, LOCATE('-', batch_no) + 2) AS UNSIGNED) ASC,
      batch_no ASC
  `;




  db.query(sql, [productName], (err, batches) => {
    if (err) {
      console.error('❌ Error fetching batches:', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (batches.length === 0) {
      return res.json({ success: false, message: 'No available batches for this product' });
    }

    // ✅ STEP 2: Calculate total available stock across all batches
    const totalStock = batches.reduce((sum, b) => sum + b.stock, 0);

    if (requestedQty > totalStock) {
      return res.json({
        success: false,
        message: `Only ${totalStock} item(s) available across all batches. Cannot sell ${requestedQty}.`,
        totalStock
      });
    }

    // ✅ STEP 3: Distribute quantity using FIFO (oldest batch first)
    const allocation = [];
    let remaining = requestedQty;

    for (const batch of batches) {
      if (remaining <= 0) break;

      const takeQty = Math.min(batch.stock, remaining);
      allocation.push({
        id: batch.id,
        name: batch.name,
        product_code: batch.product_code,
        batch_no: batch.batch_no,
        price: parseFloat(batch.price),
        cost_price: parseFloat(batch.cost_price),
        discount: parseFloat(batch.discount || 0),
        quantity: takeQty,
        availableStock: batch.stock,
        remainingStock: batch.stock - takeQty
      });

      remaining -= takeQty;
    }

    res.json({ success: true, allocation });
  });
});












// 🧾 Save invoice to database and Update Stock
app.post('/api/invoice', (req, res) => {
  const invoice = req.body;

  const sql = `
    INSERT INTO invoices (
      invoice_number, cashier, customer, gross_total, item_discount,
      overall_discount, net_total, cash, change_amount, bill_profit
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(sql, [
    invoice.invoiceNo,
    invoice.cashier,
    invoice.customer,
    invoice.grossTotal,
    invoice.itemDiscount,
    invoice.overallDiscount,
    invoice.netTotal,
    invoice.cash,
    invoice.change,
    invoice.billProfit

  ], (err) => {
    if (err) {
      console.error('Failed to save invoice:', err);
      return res.status(500).json({ success: false, message: 'Failed to save invoice' });
    }

    // ✅ NEW: Insert notification about new invoice
    const message = `New invoice created #${invoice.invoiceNo}`;
    const type = 'new-invoice';
    db.query(
      'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
      [message, invoice.cashier, type],
      (err) => {
        if (err) {
          console.error('Failed to insert invoice notification:', err);
        }
      }
    );

    // 🛒 After invoice saved, update product stock
    const products = invoice.products || [];
    products.forEach(product => {
      const updateStockSQL = `
        UPDATE products
        SET stock = stock - ?
        WHERE id = ?
      `;
      db.query(updateStockSQL, [product.quantity, product.id], (err) => {
        if (err) {
          console.error(`Failed to update stock for product ID ${product.id}:`, err);
        }
      });
    });

    // 🧾 Save individual items to invoice_items table
    const itemInsertSQL = `
      INSERT INTO invoice_items (invoice_number, product_name, quantity, price, discount_percent, value)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    invoice.items.forEach(item => {
      db.query(itemInsertSQL, [
        invoice.invoiceNo,
        item.desc,
        item.qty,
        item.price,
        item.disc,
        item.value
      ], (err) => {
        if (err) {
          console.error(`Failed to save invoice item: ${item.desc}`, err);
        }
      });
    });

    res.json({ success: true, message: 'Invoice saved and stock updated successfully!' });
  });
});











// ✅ Insert notification for printed bill
app.post('/api/print-bill-notification', (req, res) => {
  const { invoiceNo, username } = req.body;   // get username from request
  const message = `New Bill Printed Successfully — ${invoiceNo}`;
  const type = 'bill_printed';

  // Always include username (or fallback to 'system')
  db.query(
    'INSERT INTO notifications (message, username, type) VALUES (?, ?, ?)',
    [message, username || 'system', type],
    (err) => {
      if (err) {
        console.error('Failed to insert print bill notification:', err);
        return res.status(500).json({ success: false, message: 'Failed to save notification' });
      }
      res.json({ success: true });
    }
  );
});









// 🧾Improved Sales History with Proper Filtering
app.get('/api/sales-history', (req, res) => {
  const { from, to, customer } = req.query;
  console.log("Filters → From:", from, "| To:", to, "| Customer:", customer);

  let sqlInvoices = `
    SELECT * FROM invoices
    WHERE 1=1
  `;
  const values = [];

  if (from) {
    sqlInvoices += ' AND DATE(created_at) >= ?';
    values.push(from);
  }

  if (to) {
    sqlInvoices += ' AND DATE(created_at) <= ?';
    values.push(to);
  }

  if (customer) {
    sqlInvoices += ' AND customer = ?';
    values.push(customer);
  }

  sqlInvoices += ' ORDER BY created_at DESC';

  db.query(sqlInvoices, values, (err, invoiceResults) => {
    if (err) {
      console.error('DB error fetching invoices:', err);
      return res.status(500).json({ error: 'Failed to fetch invoices' });
    }

    if (invoiceResults.length === 0) {
      return res.json([]);
    }

    db.query('SELECT * FROM invoice_items', (err, itemResults) => {
      if (err) {
        console.error('DB error fetching invoice items:', err);
        return res.status(500).json({ error: 'Failed to fetch invoice items' });
      }

      const invoiceMap = {};
      invoiceResults.forEach(inv => {
        invoiceMap[inv.invoice_number] = { ...inv, items: [] };
      });

      itemResults.forEach(item => {
        if (invoiceMap[item.invoice_number]) {
          invoiceMap[item.invoice_number].items.push(item);
        }
      });

      res.json(Object.values(invoiceMap));
    });
  });
});





// 🧾 API to Generate Sales Report by Product
// 🟢 Replace it with this NEW version:

app.get('/api/sales-report', (req, res) => {
  const { from, to } = req.query;

  let sql = `
    SELECT 
      ii.product_name,
      SUM(ii.quantity) AS total_quantity,
      SUM(ii.value) AS total_value,
      
      

      COALESCE(p.cost_price, 0) AS cost_price,
      SUM(ii.quantity * COALESCE(p.cost_price, 0)) AS estimated_cost,
      SUM(ii.value - (ii.quantity * COALESCE(p.cost_price, 0))) AS estimated_profit
    FROM invoice_items ii
    INNER JOIN invoices inv ON ii.invoice_number = inv.invoice_number
    
    LEFT JOIN products p 
    ON TRIM(LOWER(SUBSTRING_INDEX(ii.product_name, ' (', 1))) = TRIM(LOWER(p.name))

    WHERE 1=1
  `;

  const values = [];
  if (from) {
    sql += ' AND inv.created_at >= ?';
    values.push(from);
  }

  if (to) {
    sql += ' AND inv.created_at <= ?';
    values.push(to + ' 23:59:59');
  }


  // marked area
  sql += ' GROUP BY ii.product_name, p.cost_price ORDER BY total_value DESC';

  db.query(sql, values, (err, results) => {
    if (err) {
      console.error('DB error fetching enhanced sales report:', err);
      return res.status(500).json({ error: 'Failed to fetch enhanced sales report' });
    }

    res.json(results);
  });
});








// 📊 Earnings API (Daily, Monthly, Yearly)

// 🗓️ Earnings of the Day
app.get('/api/earnings/daily', (req, res) => {
  const { date } = req.query;
  const sql = 'SELECT SUM(bill_profit) AS amount FROM invoices WHERE DATE(created_at) = ?';
  db.query(sql, [date], (err, results) => {
    if (err) {
      console.error('DB error fetching daily earnings:', err);
      return res.status(500).json({ error: 'Failed to fetch daily earnings' });
    }
    res.json({ amount: results[0].amount || 0 });
  });
});

// 📆 Earnings of the Month
app.get('/api/earnings/monthly', (req, res) => {
  const { year, month } = req.query;
  const sql = `
    SELECT SUM(bill_profit) AS amount 
    FROM invoices 
    WHERE YEAR(created_at) = ? AND MONTH(created_at) = ?
  `;
  db.query(sql, [year, month], (err, results) => {
    if (err) {
      console.error('DB error fetching monthly earnings:', err);
      return res.status(500).json({ error: 'Failed to fetch monthly earnings' });
    }
    res.json({ amount: results[0].amount || 0 });
  });
});


// 📅 Earnings of the Year
app.get('/api/earnings/yearly', (req, res) => {
  const { year } = req.query;
  const sql = 'SELECT SUM(bill_profit) AS amount FROM invoices WHERE YEAR(created_at) = ?';
  db.query(sql, [year], (err, results) => {
    if (err) {
      console.error('DB error fetching yearly earnings:', err);
      return res.status(500).json({ error: 'Failed to fetch yearly earnings' });
    }
    res.json({ amount: results[0].amount || 0 });
  });
});



// 📤 Export Earnings as CSV
app.get('/api/earnings/export', (req, res) => {
  const { date } = req.query;
  if (!date) {
    return res.status(400).send('Date is required');
  }

  const selectedDate = new Date(date);
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1;

  const dailySQL = 'SELECT SUM(bill_profit) AS amount FROM invoices WHERE DATE(created_at) = ?';
  const monthlySQL = 'SELECT SUM(bill_profit) AS amount FROM invoices WHERE YEAR(created_at) = ? AND MONTH(created_at) = ?';
  const yearlySQL = 'SELECT SUM(bill_profit) AS amount FROM invoices WHERE YEAR(created_at) = ?';

  let dailyAmount = 0;
  let monthlyAmount = 0;
  let yearlyAmount = 0;

  db.query(dailySQL, [date], (err, dailyResults) => {
    if (err) return res.status(500).send('Error fetching daily earnings');
    dailyAmount = dailyResults[0].amount || 0;

    db.query(monthlySQL, [year, month], (err, monthlyResults) => {
      if (err) return res.status(500).send('Error fetching monthly earnings');
      monthlyAmount = monthlyResults[0].amount || 0;

      db.query(yearlySQL, [year], (err, yearlyResults) => {
        if (err) return res.status(500).send('Error fetching yearly earnings');
        yearlyAmount = yearlyResults[0].amount || 0;

        // CSV content
        const formattedDate = selectedDate.toISOString().split('T')[0]; // ensures YYYY-MM-DD
        const csv = `Date,Day Earnings,Month Earnings,Year Earnings\n${formattedDate},${dailyAmount},${monthlyAmount},${yearlyAmount}`;


        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="earnings-${date}.csv"`);
        res.send(csv);
      });
    });
  });
});








// 📦 LOW STOCK ALERT API — used by dashboard.html low-stock icon
app.get('/api/low-stock', (req, res) => {

  const sql = `
  SELECT product_code
  FROM products
  WHERE
    (reorder_level > 0 AND stock <= reorder_level)
    OR (
      reorder_level = 0 AND (
        (price <= 5000 AND stock <= 10)
        OR (price > 5000 AND price < 10000 AND stock <= 6)
        OR (price >= 10000 AND stock <= 3)
      )
    )
`;


  db.query(sql, (err, results) => {
    if (err) {
      console.error("Error fetching low stock products:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    const productCodes = results.map(p => p.product_code);
    res.json({ success: true, count: productCodes.length, products: productCodes });
  });
});






















// 🔐 Handle username & password update
app.post('/update-user', (req, res) => {
  const { currentPassword, newUsername, newPassword } = req.body;

  // Check if current credentials match
  const checkSql = 'SELECT * FROM users WHERE password = ?';
  db.query(checkSql, [currentPassword], (err, results) => {
    if (err) {
      console.error('Error checking current password:', err);
      return res.status(500).json({ success: false, message: 'Server error' });
    }

    if (results.length === 0) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    const updateSql = 'UPDATE users SET username = ?, password = ? WHERE id = ?';
    db.query(updateSql, [newUsername, newPassword, results[0].id], (err) => {
      if (err) {
        console.error('Error updating user:', err);
        return res.status(500).json({ success: false, message: 'Failed to update credentials' });
      }

      res.json({ success: true, message: 'Credentials updated successfully' });
    });
  });
});













// 🟢 Update User Profile Image (upload from device)
app.post('/update-user-image/:username', upload.single('image'), (req, res) => {
  const username = req.params.username;

  if (!username) {
    return res.status(400).json({ success: false, message: 'Username required' });
  }

  // ✅ Determine image path
  let imagePath = '/uimage/default.jpg';
  if (req.file && req.file.filename) {
    imagePath = '/uimage/' + req.file.filename;
  }

  const sql = 'UPDATE users SET image = ? WHERE username = ?';
  db.query(sql, [imagePath, username], (err, result) => {
    if (err) {
      console.error('Error updating user image:', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'User not found!' });
    }

    res.json({ success: true, message: 'Profile image updated successfully!', image: imagePath });
  });
});








// 👤 Return currently logged-in user info (used to show username + image)
app.get('/api/logged-in-user', (req, res) => {
  const password = req.query.pass;

  const sql = 'SELECT username, image FROM users WHERE password = ? LIMIT 1';
  db.query(sql, [password], (err, results) => {
    if (err) {
      console.error('Error fetching user info:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(401).json({ error: 'No user found' });
    }

    res.json(results[0]);
  });
});






// ✅ Return user info based on username (sent from frontend)
app.post('/api/user-info', (req, res) => {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({ success: false, message: 'Username required' });
  }

  const sql = 'SELECT username, image FROM users WHERE username = ?';
  db.query(sql, [username], (err, results) => {
    if (err) {
      console.error('DB error in /api/user-info:', err);
      return res.status(500).json({ success: false, message: 'Server error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, user: results[0] });
  });
});







// ✅ Route to handle add-purchase form WITH COMPLETE VALIDATION
app.post('/add-purchase', (req, res) => {
  const {
    name,
    product_code,
    batch_no,
    supplier,
    quantity,
    purchased_price,
    purchase_date,
    expiry_date,
    manufacture_date
  } = req.body;

  // ✅ VALIDATION STEP 1: CHECK IF PRODUCT CODE EXISTS IN PRODUCTS TABLE
  const checkProductsTableQuery = `SELECT product_code FROM products WHERE product_code = ?`;

  db.query(checkProductsTableQuery, [product_code], (err, productsResults) => {
    if (err) {
      console.error("❌ Error checking products table:", err);
      return res.json({ success: false, message: "Database error while checking products table", error: err });
    }

    // ✅ If product code found in PRODUCTS table → REJECT
    if (productsResults.length > 0) {
      return res.json({
        success: false,
        message: `❌ Product code "${product_code}" already exists in Products table. Cannot add purchase.`
      });
    }

    // ✅ VALIDATION STEP 2: CHECK IF PRODUCT CODE EXISTS IN PURCHASES TABLE
    const checkPurchasesCodeQuery = `SELECT product_code FROM purchases WHERE product_code = ?`;

    db.query(checkPurchasesCodeQuery, [product_code], (err, purchasesCodeResults) => {
      if (err) {
        console.error("❌ Error checking purchases table for product code:", err);
        return res.json({ success: false, message: "Database error while checking purchases table", error: err });
      }

      // ✅ If product code found in PURCHASES table → REJECT
      if (purchasesCodeResults.length > 0) {
        return res.json({
          success: false,
          message: `❌ Product code "${product_code}" already exists in Purchases table. Cannot add duplicate.`
        });
      }

      // ✅ VALIDATION STEP 3: CHECK IF SAME BATCH NO + PRODUCT CODE COMBINATION EXISTS IN PURCHASES TABLE
      const checkBatchAndCodeQuery = `
        SELECT * FROM purchases 
        WHERE batch_no = ? AND product_code = ?
      `;

      db.query(checkBatchAndCodeQuery, [batch_no, product_code], (err, batchResults) => {
        if (err) {
          console.error("❌ Error checking batch + code combination:", err);
          return res.json({ success: false, message: "Database error while checking batch combination", error: err });
        }

        // ✅ If BOTH batch_no AND product_code match → REJECT
        if (batchResults.length > 0) {
          return res.json({
            success: false,
            message: `❌ A purchase with Batch No "${batch_no}" and Product Code "${product_code}" already exists. Cannot add duplicate.`
          });
        }

        // ✅ VALIDATION STEP 4: CHECK IF SAME NAME + BATCH NO COMBINATION EXISTS IN PRODUCTS TABLE
        const checkNameBatchInProductsQuery = `
          SELECT * FROM products 
          WHERE name = ? AND batch_no = ?
        `;

        db.query(checkNameBatchInProductsQuery, [name, batch_no], (err, nameProductsResults) => {
          if (err) {
            console.error("❌ Error checking name + batch in products table:", err);
            return res.json({ success: false, message: "Database error while checking products table", error: err });
          }

          // ✅ If SAME name + batch_no found in PRODUCTS table → REJECT
          if (nameProductsResults.length > 0) {
            return res.json({
              success: false,
              message: `❌ A product with Name "${name}" and Batch No "${batch_no}" already exists in Products table. Cannot add duplicate.`
            });
          }

          // ✅ VALIDATION STEP 5: CHECK IF SAME NAME + BATCH NO COMBINATION EXISTS IN PURCHASES TABLE
          const checkNameBatchInPurchasesQuery = `
            SELECT * FROM purchases 
            WHERE name = ? AND batch_no = ?
          `;

          db.query(checkNameBatchInPurchasesQuery, [name, batch_no], (err, namePurchasesResults) => {
            if (err) {
              console.error("❌ Error checking name + batch in purchases table:", err);
              return res.json({ success: false, message: "Database error while checking purchases table", error: err });
            }

            // ✅ If SAME name + batch_no found in PURCHASES table → REJECT
            if (namePurchasesResults.length > 0) {
              return res.json({
                success: false,
                message: `❌ A purchase with Name "${name}" and Batch No "${batch_no}" already exists in Purchases table. Cannot add duplicate.`
              });
            }

            // ✅ ALL VALIDATIONS PASSED → INSERT NEW PURCHASE INTO DATABASE
            const insertQuery = `
              INSERT INTO purchases (name, product_code, batch_no, supplier, quantity, purchased_price, purchase_date, expiry_date, manufacture_date)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            db.query(insertQuery, [
              name,
              product_code,
              batch_no,
              supplier,
              quantity,
              purchased_price,
              purchase_date,
              expiry_date,
              manufacture_date
            ], (err, result) => {
              if (err) {
                console.error("❌ Error inserting purchase:", err);
                return res.json({ success: false, message: "Database error during insert", error: err });
              }

              // ✅ SUCCESS: Purchase added successfully
              res.json({ success: true, message: "✅ Purchase added successfully!" });
            });
          });
        });
      });
    });
  });
});





// ✅ Route to handle purchase history with optional date filtering
app.get('/api/purchases-history', (req, res) => {
  const { from, to } = req.query;

  let query = `SELECT * FROM purchases`;
  const params = [];

  if (from && to) {
    query += ` WHERE DATE(purchase_date) BETWEEN ? AND ?`;
    params.push(from, to);
  }

  query += ` ORDER BY purchase_date DESC`;

  db.query(query, params, (err, results) => {
    if (err) {
      console.error("Error fetching purchase history:", err);
      return res.status(500).json({ success: false, message: "Database error", error: err });
    }

    res.json({ success: true, data: results });
  });
});








// ✅ Route to delete a purchase by ID
app.delete('/api/delete-purchase/:id', (req, res) => {
  const purchaseId = req.params.id;

  const deleteQuery = `DELETE FROM purchases WHERE id = ?`;

  db.query(deleteQuery, [purchaseId], (err, result) => {
    if (err) {
      console.error("❌ Error deleting purchase:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Purchase not found" });
    }

    res.json({ success: true });
  });
});








// ✅ 1. Get a single purchase by ID
app.get('/api/purchase/:id', (req, res) => {
  const id = req.params.id;
  db.query('SELECT * FROM purchases WHERE id = ?', [id], (err, results) => {
    if (err) {
      console.error("Error fetching purchase:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }
    if (results.length === 0) {
      return res.status(404).json({ success: false, message: "Purchase not found" });
    }
    // res.json({ success: true, purchase: results[0] });

    const purchase = results[0];
    const formatDate = (d) => d ? new Date(d).toISOString().split("T")[0] : '';

    purchase.purchase_date = formatDate(purchase.purchase_date);
    purchase.expiry_date = formatDate(purchase.expiry_date);
    purchase.manufacture_date = formatDate(purchase.manufacture_date);

    res.json({ success: true, purchase });

  });
});






// ✅ 2. Update a purchase by ID
app.put('/api/purchase/:id', (req, res) => {
  const id = req.params.id;
  const {
    name,
    product_code,
    batch_no,
    supplier,
    quantity,
    purchased_price,
    purchase_date,
    expiry_date,
    manufacture_date
  } = req.body;


  const query = `
    UPDATE purchases
    SET name = ?, product_code = ?, batch_no = ?, supplier = ?, quantity = ?, purchased_price = ?,
        purchase_date = ?, expiry_date = ?, manufacture_date = ?

    WHERE id = ?
  `;

  db.query(query, [
    name,
    product_code,
    batch_no,
    supplier,
    quantity,
    purchased_price,
    purchase_date,
    expiry_date,
    manufacture_date,
    id



  ], (err, result) => {
    if (err) {
      console.error("Error updating purchase:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Purchase not found" });
    }
    res.json({ success: true });
  });
});















// 🟢 Serve Dashboard Page with Sidebar Navigation
app.get('/dashboard', (req, res) => {
  res.sendFile(__dirname + '/public/dashboard.html');
});


// 🟢 Serve Management Page
app.get('/Management', (req, res) => {
  res.sendFile(__dirname + '/public/Management.html');
});


// 🟢 Serve Add Product Page
app.get('/add-product', (req, res) => {
  res.sendFile(__dirname + '/public/add-product.html');
});



// 🟢 Serve Edit Product Page
app.get('/edit-product', (req, res) => {
  res.sendFile(__dirname + '/public/edit-product.html');
});


// 🟢 Serve Client Management Page at "/client" (Fix for your issue)
app.get('/client', (req, res) => {
  res.sendFile(__dirname + '/public/client.html');
});


// 🟢 Serve Add Client Page
app.get('/add-client', (req, res) => {
  res.sendFile(__dirname + '/public/add-client.html');
});

// 🟢 Serve Edit Client Page
app.get('/edit-client', (req, res) => {
  res.sendFile(__dirname + '/public/edit-client.html');
});



// 🧾 Serve Invoice Page
app.get('/invoice', (req, res) => {
  res.sendFile(__dirname + '/public/invoice.html');
});


// 🧾 Serve print-bill Page
app.get('/print-bill', (req, res) => {
  res.sendFile(__dirname + '/public/print-bill.html');
});

// 🧾 Serve notification Page
app.get('/notification', (req, res) => {
  res.sendFile(__dirname + '/public/notification.html');
});


// 🧾 Serve purchases Page
app.get('/purchases', (req, res) => {
  res.sendFile(__dirname + '/public/purchases.html');
});


// 🧾 Serve Add purchases Page
app.get('/add-purchases', (req, res) => {
  res.sendFile(__dirname + '/public/add-purchases.html');
});



// 🧾 Serve Edit purchases Page
app.get('/edit-purchases', (req, res) => {
  res.sendFile(__dirname + '/public/edit-purchases.html');
});




// 🛒 Serve Sales History Page
app.get('/sales-history', (req, res) => {
  res.sendFile(__dirname + '/public/sales-history.html');
});


// 🛒 Serve Sales Report Page
app.get('/sales-report', (req, res) => {
  res.sendFile(__dirname + '/public/sales-report.html');
});


// 🛒 Serve Finance  Page
app.get('/finance', (req, res) => {
  res.sendFile(__dirname + '/public/finance.html');
});

// 🧑 Serve User Settings Page
app.get('/user', (req, res) => {
  res.sendFile(__dirname + '/public/user.html');
});






// 🛎️ Get latest notifications (limit to recent 10)
app.get('/api/notifications', (req, res) => {
  const sql = 'SELECT * FROM notifications ORDER BY created_at DESC LIMIT 10';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('DB error fetching notifications:', err);
      return res.status(500).json({ error: 'Failed to fetch notifications' });
    }
    res.json(results);
  });
});

// 🛎️ Get unread notification count
app.get('/api/notifications/unread-count', (req, res) => {
  const sql = 'SELECT COUNT(*) AS count FROM notifications WHERE is_read = 0';
  db.query(sql, (err, results) => {
    if (err) {
      console.error('DB error fetching unread count:', err);
      return res.status(500).json({ error: 'Failed to fetch unread count' });
    }
    res.json({ count: results[0].count });
  });
});

// 🛎️ Mark all notifications as read
app.post('/api/notifications/mark-read', (req, res) => {
  const sql = 'UPDATE notifications SET is_read = 1 WHERE is_read = 0';
  db.query(sql, (err) => {
    if (err) {
      console.error('DB error marking notifications as read:', err);
      return res.status(500).json({ error: 'Failed to mark as read' });
    }
    res.json({ success: true });
  });
});


















// 📊 DASHBOARD STATS API
app.get('/api/dashboard/stats', (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  let stats = {
    totalProducts: 0,
    totalStockValue: 0,
    totalClients: 0,
    todaySales: 0,
    todayProfit: 0,
    lowStockCount: 0,
    pendingPurchases: 0
  };

  // 1. Total Products & Stock Value
  // db.query('SELECT COUNT(*) as count, SUM(stock * price) as stockValue FROM products', (err, result) => {
  //   if (!err && result[0]) {
  //     stats.totalProducts = result[0].count || 0;
  //     stats.totalStockValue = parseFloat(result[0].stockValue || 0);
  //   }


  // 1. Total Products & Stock Value (only products with stock > 0)
  db.query('SELECT COUNT(*) as count, SUM(stock * price) as stockValue FROM products WHERE stock > 0', (err, result) => {
    if (!err && result[0]) {
      stats.totalProducts = result[0].count || 0;
      stats.totalStockValue = parseFloat(result[0].stockValue || 0);
    }

    // 2. Total Clients
    db.query('SELECT COUNT(*) as count FROM clients', (err, result) => {
      if (!err && result[0]) {
        stats.totalClients = result[0].count || 0;
      }

      // 3. Today's Sales & Profit
      db.query('SELECT SUM(net_total) as sales, SUM(bill_profit) as profit FROM invoices WHERE DATE(created_at) = ?', [today], (err, result) => {
        if (!err && result[0]) {
          stats.todaySales = parseFloat(result[0].sales || 0);
          stats.todayProfit = parseFloat(result[0].profit || 0);
        }

        // 4. Low Stock Count
        db.query(`
          SELECT COUNT(*) as count FROM products 
          WHERE (reorder_level > 0 AND stock <= reorder_level)
          OR (reorder_level = 0 AND (
            (price <= 5000 AND stock <= 10)
            OR (price > 5000 AND price < 10000 AND stock <= 6)
            OR (price >= 10000 AND stock <= 3)
          ))
        `, (err, result) => {
          if (!err && result[0]) {
            stats.lowStockCount = result[0].count || 0;
          }

          // 5. Pending Purchases
          // db.query('SELECT COUNT(*) as count FROM purchases', (err, result) => {
          //   if (!err && result[0]) {
          //     stats.pendingPurchases = result[0].count || 0;
          //   }

          //   res.json(stats);
          // });


          // 5. Pending Purchases (purchases not yet in products table)
          db.query(`
            SELECT COUNT(*) as count 
            FROM purchases 
            WHERE product_code NOT IN (SELECT product_code FROM products)
          `, (err, result) => {
            if (!err && result[0]) {
              stats.pendingPurchases = result[0].count || 0;
            }

            res.json(stats);
          });



        });
      });
    });
  });
});










// 📈 SALES TREND API (Last 7 Days)
app.get('/api/dashboard/sales-trend', (req, res) => {
  const sql = `
    SELECT 
      DATE(created_at) as sale_date,
      SUM(net_total) as total_sales,
      COUNT(*) as invoice_count
    FROM invoices 
    WHERE DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    GROUP BY DATE(created_at)
    ORDER BY sale_date ASC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching sales trend:', err);
      return res.status(500).json({ error: 'Failed to fetch sales trend' });
    }

    // Fill missing dates with zero sales
    const today = new Date();
    const last7Days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const found = results.find(r => r.sale_date === dateStr);
      last7Days.push({
        date: dateStr,
        sales: found ? parseFloat(found.total_sales) : 0,
        invoices: found ? found.invoice_count : 0
      });
    }

    res.json(last7Days);
  });
});




// 🥧 TOP 5 SELLING PRODUCTS API
app.get('/api/dashboard/top-products', (req, res) => {
  const sql = `
    SELECT 
      ii.product_name,
      SUM(ii.quantity) as total_quantity,
      SUM(ii.value) as total_sales
    FROM invoice_items ii
    INNER JOIN invoices inv ON ii.invoice_number = inv.invoice_number
    WHERE inv.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    GROUP BY ii.product_name
    ORDER BY total_sales DESC
    LIMIT 5
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching top products:', err);
      return res.status(500).json({ error: 'Failed to fetch top products' });
    }

    res.json(results);
  });
});





// 🧾 RECENT INVOICES API (Last 5)
app.get('/api/dashboard/recent-invoices', (req, res) => {
  const sql = `
    SELECT 
      invoice_number,
      customer,
      net_total,
      created_at
    FROM invoices
    ORDER BY created_at DESC
    LIMIT 5
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching recent invoices:', err);
      return res.status(500).json({ error: 'Failed to fetch recent invoices' });
    }

    res.json(results);
  });
});





// ⏰ EXPIRING PRODUCTS API (Next 30 Days)
app.get('/api/dashboard/expiring-products', (req, res) => {
  const sql = `
    SELECT 
      name,
      product_code,
      batch_no,
      stock,
      expiry_date,
      DATEDIFF(expiry_date, CURDATE()) as days_until_expiry
    FROM products
    WHERE expiry_date IS NOT NULL
      AND expiry_date >= CURDATE()
      AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
      AND stock > 0
    ORDER BY expiry_date ASC
    LIMIT 10
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching expiring products:', err);
      return res.status(500).json({ error: 'Failed to fetch expiring products' });
    }

    res.json(results);
  });
});







// 🚨 OUT OF STOCK PRODUCTS API
app.get('/api/dashboard/out-of-stock', (req, res) => {
  const sql = `
    SELECT 
      name,
      product_code,
      batch_no,
      price,
      expiry_date
    FROM products
    WHERE stock = 0
    ORDER BY name ASC
    LIMIT 20
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching out of stock products:', err);
      return res.status(500).json({ error: 'Failed to fetch out of stock products' });
    }

    res.json(results);
  });
});




app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
