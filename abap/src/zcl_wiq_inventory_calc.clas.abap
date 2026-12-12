CLASS zcl_wiq_inventory_calc DEFINITION PUBLIC CREATE PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS stock_value
      IMPORTING iv_quantity     TYPE i
                iv_price_cents  TYPE i
      RETURNING VALUE(rv_value) TYPE i.
    CLASS-METHODS needs_reorder
      IMPORTING iv_stock          TYPE i
                iv_reorder_point  TYPE i
      RETURNING VALUE(rv_reorder) TYPE abap_bool.
    CLASS-METHODS can_issue
      IMPORTING iv_stock        TYPE i
                iv_issue_qty    TYPE i
      RETURNING VALUE(rv_ok)    TYPE abap_bool.
ENDCLASS.

CLASS zcl_wiq_inventory_calc IMPLEMENTATION.
  METHOD stock_value.
    rv_value = iv_quantity * iv_price_cents.
  ENDMETHOD.
  METHOD needs_reorder.
    IF iv_stock <= iv_reorder_point.
      rv_reorder = abap_true.
    ELSE.
      rv_reorder = abap_false.
    ENDIF.
  ENDMETHOD.
  METHOD can_issue.
    IF iv_issue_qty > 0 AND iv_issue_qty <= iv_stock.
      rv_ok = abap_true.
    ELSE.
      rv_ok = abap_false.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
