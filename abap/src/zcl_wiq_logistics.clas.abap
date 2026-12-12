CLASS zcl_wiq_logistics DEFINITION PUBLIC CREATE PUBLIC.
 PUBLIC SECTION.
 CLASS-METHODS cargo_ok IMPORTING iv_weight TYPE i iv_capacity TYPE i RETURNING VALUE(rv_result) TYPE i.
 CLASS-METHODS temperature_ok IMPORTING iv_reading TYPE i iv_minimum TYPE i iv_maximum TYPE i RETURNING VALUE(rv_result) TYPE i.
 CLASS-METHODS storage_ok IMPORTING iv_used TYPE i iv_incoming TYPE i iv_capacity TYPE i RETURNING VALUE(rv_result) TYPE i.
 CLASS-METHODS replenishment IMPORTING iv_stock TYPE i iv_target TYPE i RETURNING VALUE(rv_result) TYPE i.
ENDCLASS.
CLASS zcl_wiq_logistics IMPLEMENTATION.
 METHOD cargo_ok.
 IF iv_weight <= iv_capacity.
 rv_result = 1.
 ELSE.
 rv_result = 0.
 ENDIF.
 ENDMETHOD.
 METHOD temperature_ok.
 IF iv_minimum <= iv_reading AND iv_reading <= iv_maximum.
 rv_result = 1.
 ELSE.
 rv_result = 0.
 ENDIF.
 ENDMETHOD.
 METHOD storage_ok.
 IF iv_used + iv_incoming <= iv_capacity.
 rv_result = 1.
 ELSE.
 rv_result = 0.
 ENDIF.
 ENDMETHOD.
 METHOD replenishment.
 rv_result = iv_target - iv_stock.
 IF rv_result < 0.
 rv_result = 0.
 ENDIF.
 ENDMETHOD.
ENDCLASS.
