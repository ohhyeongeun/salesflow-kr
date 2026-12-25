-- 월별 주문 수와 매출 (날짜 함수)
SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS month,
       COUNT(DISTINCT o.order_id) AS orders,
       SUM(p.price * i.quantity) AS revenue
FROM salesflow.orders o
JOIN salesflow.order_items i ON i.order_id = o.order_id
JOIN salesflow.products p ON p.product_id = i.product_id
WHERE (%(start)s::date IS NULL OR o.order_date >= %(start)s::date)
  AND (%(end)s::date IS NULL OR o.order_date <= %(end)s::date)
GROUP BY 1
ORDER BY 1;
