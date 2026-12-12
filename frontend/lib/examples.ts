export const EXAMPLES: { title: string; sql: string }[] = [
  { title: "Select all employees", sql: "SELECT * FROM employees;" },
  {
    title: "Filter & sort",
    sql: "SELECT first_name, last_name, salary\nFROM employees\nWHERE salary > 8000\nORDER BY salary DESC;",
  },
  {
    title: "Join employees & departments",
    sql: "SELECT e.first_name, e.last_name, d.department_name\nFROM employees e\nLEFT JOIN departments d ON d.department_id = e.department_id\nORDER BY d.department_name;",
  },
  {
    title: "Group by & aggregates",
    sql: "SELECT d.department_name, COUNT(*) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary\nFROM employees e\nJOIN departments d ON d.department_id = e.department_id\nGROUP BY d.department_name\nHAVING COUNT(*) > 1\nORDER BY avg_salary DESC;",
  },
  {
    title: "Self join (manager)",
    sql: "SELECT e.first_name || ' ' || e.last_name AS employee,\n       m.first_name || ' ' || m.last_name AS manager\nFROM employees e\nLEFT JOIN employees m ON m.employee_id = e.manager_id;",
  },
  {
    title: "Subquery",
    sql: "SELECT first_name, last_name, salary\nFROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);",
  },
  {
    title: "Window function",
    sql: "SELECT first_name, department_id, salary,\n       RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank\nFROM employees;",
  },
  {
    title: "CTE – order totals",
    sql: "WITH totals AS (\n  SELECT o.customer_id, SUM(o.quantity * p.price) AS total\n  FROM orders o JOIN products p ON p.product_id = o.product_id\n  GROUP BY o.customer_id\n)\nSELECT c.name, t.total\nFROM totals t JOIN customers c ON c.customer_id = t.customer_id\nORDER BY t.total DESC;",
  },
  {
    title: "Create, insert & query a table",
    sql: "CREATE TABLE students (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  grade INTEGER\n);\n\nINSERT INTO students (name, grade) VALUES ('Ada', 95), ('Linus', 88), ('Grace', 92);\n\nUPDATE students SET grade = grade + 1 WHERE name = 'Linus';\n\nSELECT * FROM students;",
  },
];

