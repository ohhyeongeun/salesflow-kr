-- 고객별 주문 수, 총매출, 평균 주문 금액 (다중 JOIN + GROUP BY)
SELECT c.customer_id, c.name, c.city,
       COUNT(DISTINCT o.order_id) AS orders,
       SUM(p.price * i.quantity) AS revenue,
       ROUND(SUM(p.price * i.quantity) / COUNT(DISTINCT o.order_id), 2) AS avg_order_value
FROM salesflow.customers c
JOIN salesflow.orders o ON o.customer_id = c.customer_id
JOIN salesflow.order_items i ON i.order_id = o.order_id
JOIN salesflow.products p ON p.product_id = i.product_id
WHERE (%(start)s::date IS NULL OR o.order_date >= %(start)s::date)
  AND (%(end)s::date IS NULL OR o.order_date <= %(end)s::date)
GROUP BY c.customer_id, c.name, c.city
ORDER BY revenue DESC, c.customer_id;
