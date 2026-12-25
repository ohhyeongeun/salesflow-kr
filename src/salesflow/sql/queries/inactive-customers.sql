-- 기간 안에 주문이 없는 고객 (LEFT JOIN: 기간 조건은 WHERE가 아니라 ON에 둡니다)
SELECT c.customer_id, c.name, c.city, c.joined_at
FROM salesflow.customers c
LEFT JOIN salesflow.orders o
       ON o.customer_id = c.customer_id
      AND (%(start)s::date IS NULL OR o.order_date >= %(start)s::date)
      AND (%(end)s::date IS NULL OR o.order_date <= %(end)s::date)
WHERE o.order_id IS NULL
ORDER BY c.customer_id;
