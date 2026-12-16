<?php
 $a=12;
  $b=17;
   $sum;
    $sum=$a+$b;
    echo $sum;
    $user_name = "አበበ"; // መረጃውን አንድ ጊዜ እዚህ ጋር ያዝነው

echo "ሰላም $user_name!";
echo "$user_name ሆይ፣ እንኳን ወደ ሲስተሙ መጣህ።";
echo "$user_name የዛሬ ውጤትህ 90 ነው።";
/*
echo "ሰላም አበበ!";
echo "አበበ ሆይ፣ እንኳን ወደ ሲስተሙ መጣህ።";
echo "አበበ፣ የዛሬ ውጤትህ 90 ነው።";*/
    $user_nam = "አበበbbb"; // መረጃውን አንድ ጊዜ እዚህ ጋር ያዝነው
    $user_nam = "አበበbnnnn"; // መረጃውን አንድ ጊዜ እዚህ ጋር ያዝነው
echo " $user_nam";

?>
<br>
<?php
$price = 1200;

if ($price > 1000) {
    echo "እንኳን ደስ አለዎት! የ 50 ብር ቅናሽ አግኝተዋል። 🎁";
}
?>
<br>

<?php
$mark = 45;
$snamme="abel";

if ($mark >= 50) {
    echo "$snamme አልፈሃል! ወደ ዩኒቨርሲቲ እንኳን ደህና መጣህ። ✅";
} else {
    echo " $snamme አልተሳካም! በደንብ አጥና። 📚";
}
?>
<br>
<?php
echo "የ 5 ቤት ማባዣ፦ <br>";

for ($i = 1; $i <= 10; $i++) {
    $result = 5 * $i;
    echo "5 x $i = $result <br>";
}
<?php
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "school_db";

// Create connection
$conn = mysqli_connect($host, $user, $pass, $dbname);

// Check if the connection works
if (!$conn) {
    die("Connection failed: " . mysqli_connect_error());
}

?>