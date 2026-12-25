-- 카테고리별 판매 수량과 매출
SELECT p.category,
       SUM(i.quantity) AS quantity,
       SUM(p.price * i.quantity) AS revenue
FROM salesflow.orders o
JOIN salesflow.order_items i ON i.order_id = o.order_id
JOIN salesflow.products p ON p.product_id = i.product_id
WHERE (%(start)s::date IS NULL OR o.order_date >= %(start)s::date)
  AND (%(end)s::date IS NULL OR o.order_date <= %(end)s::date)
GROUP BY p.category
ORDER BY revenue DESC, p.category;
