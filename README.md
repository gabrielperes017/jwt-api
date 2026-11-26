# **API de Gerenciamento de Biblioteca**

API desenvolvida para administrar as principais operações de uma biblioteca, incluindo cadastro de livros, autores, categorias, leitores e controle de empréstimos.

## **Configuração do projeto**

Para iniciar a aplicação, instale as dependências e configure o arquivo de ambiente:

```
npm install
copy .envex .env
npm start
```

No Linux ou macOS, utilize `cp .envex .env` no lugar do comando `copy`.

Após a inicialização, a API estará disponível em:

`http://localhost:3000`

### **Variáveis de ambiente**

Configure as credenciais e os parâmetros de execução no arquivo `.env`:

```
JWT_SECRET=chave_jwt_personalizada
JWT_REFRESH_SECRET=chave_refresh_personalizada
PORT=3000
```

Utilize chaves próprias e mantenha o arquivo `.env` fora do repositório, evitando a exposição de informações sensíveis.

## **Acesso administrativo**

Na primeira execução, o sistema cria automaticamente um usuário administrador para facilitar o acesso inicial.

| Campo  | Valor                 |
| ------ | --------------------- |
| E-mail | admin\@biblioteca.com |
| Senha  | 123456                |

Recomenda-se alterar a senha padrão assim que realizar o primeiro acesso, principalmente em ambientes de produção.

## **Banco de dados e dados iniciais**

A aplicação utiliza SQLite, mantendo o banco de dados armazenado localmente.

Caso queira carregar registros de exemplo para testar as funcionalidades, execute:

```
npm run seed:demo
```
