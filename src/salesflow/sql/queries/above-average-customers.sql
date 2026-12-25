-- 구매 고객 평균보다 매출이 높은 고객 (CTE + HAVING + 서브쿼리)
WITH lines AS (
    SELECT o.customer_id, p.price * i.quantity AS line_total
    FROM salesflow.orders o
    JOIN salesflow.order_items i ON i.order_id = o.order_id
    JOIN salesflow.products p ON p.product_id = i.product_id
    WHERE (%(start)s::date IS NULL OR o.order_date >= %(start)s::date)
  AND (%(end)s::date IS NULL OR o.order_date <= %(end)s::date)
)
SELECT c.customer_id, c.name, SUM(l.line_total) AS revenue
FROM lines l
JOIN salesflow.customers c ON c.customer_id = l.customer_id
GROUP BY c.customer_id, c.name
HAVING SUM(l.line_total) > (
    SELECT AVG(t.total)
    FROM (SELECT SUM(line_total) AS total FROM lines GROUP BY customer_id) t
)
ORDER BY revenue DESC, c.customer_id;
