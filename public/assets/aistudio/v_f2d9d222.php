<?php
  // 1. ስም በሳጥን (Variable) ውስጥ እናስቀምጥ
  $studentName = "የ12ኛ ክፍል ተማሪዎች";
  
  // 2. አሁን ያለውን ሰዓት እንወቅ (በ24 ሰዓት አቆጣጠር)
  $hour = date("H");

  // 3. በቀላል አመክንዮ (Logic) እንፈትሽ
  if ($hour > 1) {
      $greeting = "እንደምን አደራችሁ";
  } else {
      $greeting = "እንደምን ዋላችሁ";
  }
  // 4. ውጤቱን እናሳይ
  echo "<h1>" . $greeting . " " . $studentName . "!</h1>";
?>