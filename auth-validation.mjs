export function validateCredentials(login,password){
 const name=String(login??'').trim();
 let loginError='',passwordError='';
 if(!name)loginError='Wpisz login.';
 else if(name.length<3||name.length>24)loginError='Login musi mieć od 3 do 24 znaków.';
 else if(!/^[a-zA-Z0-9_]+$/.test(name))loginError='Użyj liter bez polskich znaków, cyfr lub podkreślenia _. Bez spacji i myślników.';
 if(!password)passwordError='Wpisz hasło.';
 else if(password.length<8)passwordError=`Hasło jest za krótkie: ma ${password.length} znaków. Wymagane minimum to 8.`;
 else if(password.length>128)passwordError='Hasło może mieć najwyżej 128 znaków.';
 return {login:name,loginError,passwordError,valid:!loginError&&!passwordError};
}
