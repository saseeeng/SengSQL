CREATE TABLE departments (
  department_id   INTEGER PRIMARY KEY,
  department_name TEXT NOT NULL,
  location        TEXT
);

CREATE TABLE employees (
  employee_id   INTEGER PRIMARY KEY,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  email         TEXT UNIQUE,
  hire_date     TEXT,
  job_title     TEXT,
  salary        REAL,
  manager_id    INTEGER REFERENCES employees(employee_id),
  department_id INTEGER REFERENCES departments(department_id)
);

CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  city        TEXT,
  country     TEXT
);

CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  category   TEXT,
  price      REAL NOT NULL
);

CREATE TABLE orders (
  order_id    INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(customer_id),
  product_id  INTEGER REFERENCES products(product_id),
  quantity    INTEGER NOT NULL,
  order_date  TEXT
);

INSERT INTO departments VALUES
 (10,'Administration','Seattle'),
 (20,'Marketing','Toronto'),
 (30,'IT','San Francisco'),
 (40,'Sales','London'),
 (50,'Finance','New York');

INSERT INTO employees VALUES
 (100,'Steven','King','sking@example.com','2015-06-17','President',24000,NULL,10),
 (101,'Neena','Kochhar','nkochhar@example.com','2016-09-21','VP',17000,100,10),
 (102,'Lex','De Haan','ldehaan@example.com','2016-01-13','VP',17000,100,10),
 (103,'Alexander','Hunold','ahunold@example.com','2017-01-03','IT Manager',9000,102,30),
 (104,'Bruce','Ernst','bernst@example.com','2018-05-21','Programmer',6000,103,30),
 (105,'David','Austin','daustin@example.com','2018-06-25','Programmer',4800,103,30),
 (106,'Valli','Pataballa','vpataballa@example.com','2019-02-05','Programmer',4800,103,30),
 (107,'Diana','Lorentz','dlorentz@example.com','2019-02-07','Programmer',4200,103,30),
 (108,'Nancy','Greenberg','ngreenberg@example.com','2016-08-17','Finance Manager',12000,101,50),
 (109,'Daniel','Faviet','dfaviet@example.com','2016-08-16','Accountant',9000,108,50),
 (110,'John','Chen','jchen@example.com','2017-09-28','Accountant',8200,108,50),
 (111,'Michael','Hartstein','mhartstein@example.com','2017-02-17','Marketing Manager',13000,100,20),
 (112,'Pat','Fay','pfay@example.com','2018-08-17','Marketing Rep',6000,111,20),
 (113,'Den','Raphaely','draphaely@example.com','2015-12-07','Sales Manager',11000,100,40),
 (114,'Alana','Walsh','awalsh@example.com','2019-04-24','Sales Rep',3100,113,40),
 (115,'Kevin','Feeney','kfeeney@example.com','2020-05-23','Sales Rep',3000,113,40),
 (116,'Jennifer','Whalen','jwhalen@example.com','2015-09-17','Admin Assistant',4400,101,NULL);

INSERT INTO customers VALUES
 (1,'Acme Corp','Boston','USA'),
 (2,'Globex','Berlin','Germany'),
 (3,'Initech','Austin','USA'),
 (4,'Umbrella Ltd','London','UK'),
 (5,'Stark Industries','New York','USA'),
 (6,'Wayne Enterprises','Gotham','USA');

INSERT INTO products VALUES
 (1,'Laptop','Electronics',1200.00),
 (2,'Mouse','Electronics',25.50),
 (3,'Desk','Furniture',350.00),
 (4,'Chair','Furniture',150.00),
 (5,'Notebook','Stationery',3.25),
 (6,'Pen Pack','Stationery',7.99);

INSERT INTO orders VALUES
 (1,1,1,2,'2024-01-15'),
 (2,1,2,10,'2024-01-15'),
 (3,2,3,1,'2024-02-02'),
 (4,3,4,4,'2024-02-20'),
 (5,4,5,100,'2024-03-05'),
 (6,5,1,5,'2024-03-18'),
 (7,2,6,50,'2024-04-01'),
 (8,3,1,1,'2024-04-12'),
 (9,5,3,2,'2024-05-09');

