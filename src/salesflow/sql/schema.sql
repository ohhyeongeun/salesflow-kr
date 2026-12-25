CREATE SCHEMA IF NOT EXISTS salesflow;

CREATE TABLE IF NOT EXISTS salesflow.customers (
    customer_id SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    city        VARCHAR(100) NOT NULL,
    joined_at   DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS salesflow.products (
    product_id   SERIAL PRIMARY KEY,
    product_name VARCHAR(200) NOT NULL,
    category     VARCHAR(100) NOT NULL,
    price        NUMERIC(14, 2) NOT NULL CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS salesflow.orders (
    order_id    SERIAL PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES salesflow.customers (customer_id),
    order_date  DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS salesflow.order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id      INT NOT NULL REFERENCES salesflow.orders (order_id),
    product_id    INT NOT NULL REFERENCES salesflow.products (product_id),
    quantity      INT NOT NULL CHECK (quantity > 0)
);

-- PostgreSQL은 FK 컬럼에 인덱스를 자동으로 만들지 않습니다.
CREATE INDEX IF NOT EXISTS orders_customer_id_idx ON salesflow.orders (customer_id);
CREATE INDEX IF NOT EXISTS orders_order_date_idx ON salesflow.orders (order_date);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON salesflow.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON salesflow.order_items (product_id);
